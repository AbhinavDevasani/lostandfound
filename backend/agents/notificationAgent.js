import Notification from '../models/Notification.js';
import { emitToAdmins, emitToUser } from '../utils/socket.js';
import { runWithAgentLogging } from './agentLogger.js';

export const NotificationAgent = {
  name: 'Notification Agent',

  async dispatch(notifications = []) {
    if (!notifications.length) return { success: true, count: 0 };

    return runWithAgentLogging({
      agentName: this.name,
      task: `Deliver ${notifications.length} real-time user notification(s)`,
      inputReference: notifications.map((n) => `User:${n.userId}`).join(', '),
      fn: async () => {
        const created = [];
        for (const payload of notifications) {
          if (!payload.userId) continue;
          const doc = await Notification.create({
            userId: payload.userId,
            title: payload.title,
            message: payload.message,
            type: payload.type || 'system',
            relatedMatchId: payload.relatedMatchId || undefined,
            relatedItemId: payload.relatedItemId || undefined,
          });
          emitToUser(payload.userId, 'notification:new', doc.toObject());
          created.push(doc);
        }

        if (notifications.some((n) => n.type === 'admin_alert')) {
          emitToAdmins('admin:alert', { count: created.length });
        }

        return {
          success: true,
          notifications: created,
          summary: `Dispatched ${created.length} notification(s) via database & Socket.IO.`,
          logPayload: {
            count: created.length,
            types: [...new Set(notifications.map((n) => n.type))],
          },
        };
      },
    });
  },
};
