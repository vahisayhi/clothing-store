// Builds the Express app. server.js starts it. Keeping them apart makes testing easier.
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { requireJson } from './middleware/requireJson.js';
import routes from './routes/index.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(requireJson);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api', routes);

// These two must stay last
app.use(notFound);
app.use(errorHandler);

export default app;