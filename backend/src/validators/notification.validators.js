import { z } from 'zod';
import { queryBool, queryInt } from './adminCommon.js';

export const listNotificationsQuerySchema = z.object({
  page: queryInt('page', { min: 1, max: 100000, fallback: 1 }),
  limit: queryInt('limit', { min: 1, max: 50, fallback: 10 }),
  unreadOnly: queryBool('unreadOnly'),
});