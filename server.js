const express = require('express');
const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const MONGODB_DB = process.env.MONGODB_DB || 'havena_tourism';
const INQUIRIES_COLLECTION = 'inquiries';

const DATA_DIR = path.join(__dirname, 'data');
const DESTINATIONS_FILE = path.join(DATA_DIR, 'destinations.json');

const mongoClient = new MongoClient(MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
});
let dbInstance = null;

async function getDatabase() {
  if (!dbInstance) {
    await mongoClient.connect();
    dbInstance = mongoClient.db(MONGODB_DB);
  }
  return dbInstance;
}

async function getInquiriesCollection() {
  const db = await getDatabase();
  return db.collection(INQUIRIES_COLLECTION);
}

app.use(express.json({ limit: '100kb' }));
app.use((err, _req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ received: false, error: 'Invalid JSON request body.' });
  }
  next(err);
});
app.use(express.static(path.join(__dirname, 'public')));

function readDestinations() {
  const raw = fs.readFileSync(DESTINATIONS_FILE, 'utf8');
  return JSON.parse(raw);
}

app.get('/api/health', async (_req, res) => {
  let database = 'disconnected';
  try {
    const db = await getDatabase();
    await db.command({ ping: 1 });
    database = 'connected';
  } catch (_err) {
    database = 'disconnected';
  }
  res.json({ status: 'ok', database, timestamp: new Date().toISOString() });
});

app.get('/api/destinations', (req, res) => {
  try {
    let destinations = readDestinations();
    const { category, pace, q } = req.query;

    if (category && category.toLowerCase() !== 'all') {
      const targetCategory = category.toLowerCase();
      destinations = destinations.filter(
        (d) => d.category.toLowerCase() === targetCategory
      );
    }

    if (pace && pace.toLowerCase() !== 'all') {
      const targetPace = pace.toLowerCase();
      destinations = destinations.filter(
        (d) => d.pace.toLowerCase() === targetPace
      );
    }

    if (q && q.trim()) {
      const query = q.trim().toLowerCase();
      destinations = destinations.filter((d) => {
        const searchable = [
          d.name,
          d.country,
          d.region,
          d.category,
          d.tagline,
          d.description,
        ]
          .join(' ')
          .toLowerCase();
        return searchable.includes(query);
      });
    }

    res.json({ destinations });
  } catch (err) {
    console.error('Error reading destinations:', err);
    res.status(500).json({ error: 'Unable to load destinations.' });
  }
});

app.get('/api/destinations/:slug', (req, res) => {
  try {
    const destinations = readDestinations();
    const destination = destinations.find((d) => d.slug === req.params.slug);
    if (!destination) {
      return res.status(404).json({ error: 'Destination not found.' });
    }
    res.json({ destination });
  } catch (err) {
    console.error('Error reading destination:', err);
    res.status(500).json({ error: 'Unable to load destination.' });
  }
});

app.get('/api/inquiries', async (_req, res) => {
  try {
    const collection = await getInquiriesCollection();
    const inquiries = await collection
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(50)
      .toArray();
    res.json({ inquiries });
  } catch (err) {
    console.error('Error reading inquiries from MongoDB:', err);
    res.status(500).json({ error: 'Unable to load inquiries from the database.' });
  }
});

app.post('/api/inquiries', async (req, res) => {
  const {
    name,
    email,
    destination,
    travelDates,
    partySize,
    travelPace,
    message,
  } = req.body || {};

  const errors = {};
  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailPattern.test(email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!destination || typeof destination !== 'string' || !destination.trim()) {
    errors.destination = 'Please select a destination.';
  }

  if (!travelDates || typeof travelDates !== 'string' || travelDates.trim().length < 3) {
    errors.travelDates = 'Please enter your preferred travel dates or month.';
  }

  const parsedPartySize = Number(partySize);
  if (!Number.isInteger(parsedPartySize) || parsedPartySize < 1 || parsedPartySize > 20) {
    errors.partySize = 'Party size must be between 1 and 20 travelers.';
  }

  if (!message || typeof message !== 'string' || message.trim().length < 10) {
    errors.message = 'Please include a short message (at least 10 characters).';
  }

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ received: false, error: 'Validation failed.', errors });
  }

  const referenceId = `HV-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const inquiry = {
    referenceId,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    destination: destination.trim(),
    travelDates: travelDates.trim(),
    partySize: parsedPartySize,
    travelPace: (travelPace || 'Unhurried').trim(),
    message: message.trim().slice(0, 1200),
    createdAt: new Date().toISOString(),
  };

  try {
    const collection = await getInquiriesCollection();
    await collection.insertOne({ ...inquiry });

    res.status(201).json({
      received: true,
      message: 'Your trip inquiry has been received.',
      inquiry: {
        referenceId: inquiry.referenceId,
        destination: inquiry.destination,
        createdAt: inquiry.createdAt,
      },
    });
  } catch (err) {
    console.error('Error saving inquiry to MongoDB:', err);
    res.status(500).json({ received: false, error: 'Unable to save your inquiry to the database right now.' });
  }
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

async function startServer() {
  const server = app.listen(PORT, () => {
    console.log(`Havena Smart Tourism server running at http://localhost:${PORT}`);
  });

  getDatabase()
    .then(() => {
      console.log(`Connected to MongoDB (${MONGODB_URI}/${MONGODB_DB})`);
    })
    .catch((err) => {
      console.warn(`MongoDB not connected on startup (${err.message}). Will retry on inquiry requests.`);
    });

  const shutdown = async () => {
    server.close();
    await mongoClient.close().catch(() => {});
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
