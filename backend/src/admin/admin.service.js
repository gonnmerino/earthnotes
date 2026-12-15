import {
  BadRequestException,
  Dependencies,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { CollabService } from '../collab/collab.service';
import { bannedUsers } from '../utils/banned';

const searchPattern = (search) => `%${search.replace(/[\\%_]/g, '\\$&')}%`;
const pagesFor = (total, limit) => Math.max(1, Math.ceil(total / limit));

@Injectable()
@Dependencies(DataSource, CollabService)
export class AdminService {
  constructor(dataSource, collabService) {
    this.dataSource = dataSource;
    this.collabService = collabService;
  }

  async onModuleInit() {
    const rows = await this.dataSource.query(
      `SELECT id FROM users WHERE banned_at IS NOT NULL`,
    );
    rows.forEach((row) => bannedUsers.add(row.id));
  }

  async overview() {
    const [counts] = await this.dataSource.query(`
      SELECT
        (SELECT COUNT(*) FROM users)::int AS users,
        (SELECT COUNT(*) FROM users WHERE role = 'admin')::int AS admins,
        (SELECT COUNT(*) FROM users WHERE banned_at IS NOT NULL)::int AS banned,
        (SELECT COUNT(*) FROM notes WHERE deleted_at IS NULL)::int AS notes,
        (SELECT COUNT(*) FROM notes WHERE deleted_at IS NOT NULL)::int AS trashed_notes,
        (SELECT COUNT(DISTINCT nm.note_id) FROM note_members nm
          JOIN notes n ON n.id = nm.note_id AND n.deleted_at IS NULL)::int AS shared_notes,
        (SELECT COUNT(*) FROM (
          SELECT DISTINCT n.user_id, nm.user_id AS member_id
          FROM note_members nm JOIN notes n ON n.id = nm.note_id AND n.deleted_at IS NULL
        ) pairs)::int AS collaborations,
        (SELECT COUNT(*) FROM events)::int AS events
    `);

    const notesByDay = await this.dataSource.query(`
      SELECT to_char(d::date, 'YYYY-MM-DD') AS day, COALESCE(c.total, 0)::int AS total
      FROM generate_series(current_date - 13, current_date, interval '1 day') d
      LEFT JOIN (
        SELECT created_at::date AS day, COUNT(*) AS total FROM notes GROUP BY 1
      ) c ON c.day = d::date
      ORDER BY d
    `);

    const topUsers = await this.dataSource.query(`
      SELECT u.id, u.name, u.email, u.avatar_id, COUNT(n.id)::int AS notes
      FROM users u
      LEFT JOIN notes n ON n.user_id = u.id AND n.deleted_at IS NULL
      GROUP BY u.id
      ORDER BY notes DESC, u.name ASC
      LIMIT 5
    `);

    const activity = await this.dataSource.query(`
      SELECT * FROM (
        SELECT 'note_created' AS type, n.created_at AS at, u.name AS actor, u.avatar_id AS actor_avatar_id, NULL::text AS detail
        FROM notes n JOIN users u ON u.id = n.user_id
        UNION ALL
        SELECT 'note_trashed', n.deleted_at, u.name, u.avatar_id, NULL
        FROM notes n JOIN users u ON u.id = n.user_id WHERE n.deleted_at IS NOT NULL
        UNION ALL
        SELECT 'note_shared', sl.created_at, u.name, u.avatar_id, sl.role
        FROM share_links sl JOIN notes n ON n.id = sl.note_id JOIN users u ON u.id = n.user_id
        UNION ALL
        SELECT 'collaboration', nm.created_at, m.name, m.avatar_id, o.name
        FROM note_members nm
        JOIN notes n ON n.id = nm.note_id
        JOIN users o ON o.id = n.user_id
        JOIN users m ON m.id = nm.user_id
        UNION ALL
        SELECT 'event_created', e.created_at, u.name, u.avatar_id, NULL
        FROM events e JOIN users u ON u.id = e.user_id
        UNION ALL
        SELECT 'app_connected', t.created_at, u.name, u.avatar_id, NULL
        FROM api_tokens t JOIN users u ON u.id = t.user_id
        UNION ALL
        SELECT 'assistant_edit', v.created_at, u.name, u.avatar_id, NULL
        FROM note_versions v JOIN notes n ON n.id = v.note_id JOIN users u ON u.id = n.user_id
        UNION ALL
        SELECT 'user_banned', u.banned_at, u.name, u.avatar_id, NULL
        FROM users u WHERE u.banned_at IS NOT NULL
      ) activity
      ORDER BY at DESC
      LIMIT 10
    `);

    return { ...counts, notesByDay, topUsers, activity };
  }

  async users({ search, status, page, limit }) {
    const filters = [searchPattern(search), status ?? null];
    const where = `(u.name ILIKE $1 OR u.email ILIKE $1)
      AND ($2::text IS NULL
        OR ($2 = 'banned' AND u.banned_at IS NOT NULL)
        OR ($2 = 'active' AND u.banned_at IS NULL))`;

    const [{ total }] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM users u WHERE ${where}`,
      filters,
    );
    const items = await this.dataSource.query(
      `SELECT u.id, u.name, u.email, u.role, u.avatar_id, u.banned_at,
        (SELECT COUNT(*) FROM notes n WHERE n.user_id = u.id AND n.deleted_at IS NULL)::int AS notes,
        (SELECT COUNT(DISTINCT CASE WHEN n.user_id = u.id THEN nm.user_id ELSE n.user_id END)
          FROM note_members nm JOIN notes n ON n.id = nm.note_id AND n.deleted_at IS NULL
          WHERE n.user_id = u.id OR nm.user_id = u.id)::int AS collaborators
       FROM users u
       WHERE ${where}
       ORDER BY u.name ASC, u.email ASC
       LIMIT $3 OFFSET $4`,
      [...filters, limit, (page - 1) * limit],
    );

    return { items, total, page, pages: pagesFor(total, limit) };
  }

  async collaborations({ search, page, limit }) {
    const joins = `
      FROM note_members nm
      JOIN notes n ON n.id = nm.note_id AND n.deleted_at IS NULL
      JOIN users o ON o.id = n.user_id
      JOIN users m ON m.id = nm.user_id`;
    const where = `WHERE (o.name ILIKE $1 OR o.email ILIKE $1 OR m.name ILIKE $1 OR m.email ILIKE $1)`;
    const pattern = searchPattern(search);

    const [{ total }] = await this.dataSource.query(
      `SELECT COUNT(DISTINCT o.id)::int AS total ${joins} ${where}`,
      [pattern],
    );
    const owners = await this.dataSource.query(
      `SELECT o.id, o.name, o.email, o.avatar_id, o.banned_at,
        (SELECT COUNT(DISTINCT nm2.note_id)
          FROM note_members nm2
          JOIN notes n2 ON n2.id = nm2.note_id AND n2.deleted_at IS NULL
          WHERE n2.user_id = o.id)::int AS notes
       ${joins} ${where}
       GROUP BY o.id
       ORDER BY MAX(nm.created_at) DESC
       LIMIT $2 OFFSET $3`,
      [pattern, limit, (page - 1) * limit],
    );

    const pairs = await this.dataSource.query(
      `SELECT n.user_id AS owner_id, m.id, m.name, m.email, m.avatar_id, m.banned_at,
        COUNT(*)::int AS notes,
        COUNT(*) FILTER (WHERE nm.role = 'editor')::int AS editors,
        COUNT(*) FILTER (WHERE nm.role = 'lector')::int AS readers,
        MIN(nm.created_at) AS since
       ${joins}
       WHERE n.user_id = ANY($1)
       GROUP BY n.user_id, m.id
       ORDER BY MIN(nm.created_at) DESC`,
      [owners.map((owner) => owner.id)],
    );

    const items = owners.map((owner) => ({
      ...owner,
      members: pairs
        .filter((pair) => pair.owner_id === owner.id)
        .map(({ owner_id, ...member }) => member),
    }));

    return { items, total, page, pages: pagesFor(total, limit) };
  }

  async ban(adminId, id) {
    if (adminId === id) {
      throw new BadRequestException({ error: 'No podés suspenderte a vos mismo' });
    }
    const [user] = await this.dataSource.query(
      `SELECT role FROM users WHERE id = $1`,
      [id],
    );
    if (!user) throw new NotFoundException({ error: 'Usuario no encontrado' });
    if (user.role === 'admin') {
      throw new BadRequestException({ error: 'No se puede suspender a un administrador' });
    }

    await this.dataSource.query(
      `UPDATE users SET banned_at = COALESCE(banned_at, now()) WHERE id = $1`,
      [id],
    );
    await this.dataSource.query(
      `UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`,
      [id],
    );
    bannedUsers.add(id);
    this.collabService.closeUserConnections(id);
    const owned = await this.dataSource.query(`SELECT id FROM notes WHERE user_id = $1`, [id]);
    owned.forEach((note) => this.collabService.disconnectNote(note.id));
    return { id, banned: true };
  }

  async unban(id) {
    const [, count] = await this.dataSource.query(
      `UPDATE users SET banned_at = NULL WHERE id = $1`,
      [id],
    );
    if (count === 0) throw new NotFoundException({ error: 'Usuario no encontrado' });
    bannedUsers.delete(id);
    return { id, banned: false };
  }
}
