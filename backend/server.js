const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { validateImage } = require("./ai/imageValidator");
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const MONGO_URI = process.env.MONGODB_URI;
if (!MONGO_URI) {
  console.error('MongoDB connection error: MONGODB_URI environment variable is not set');
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB Atlas (database: civicfix)'))
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });

const userSchema = new mongoose.Schema({
  name: String,
  email: String,
});

const User = mongoose.model('User', userSchema);

// Issue schema (matches frontend mockIssues structure) and model
const issueSchema = new mongoose.Schema({
  id: { type: String, index: true, unique: true, sparse: true }, // e.g., ISSUE-1024
  category: String,
  urgency: String,
  status: String,
  locationText: String,
  location: {
    lat: Number,
    lng: Number,
  },
  description: String,
  photoUrl: String,
  createdAt: { type: Date, default: Date.now },
  aiVerdict: String,
  department: String,
  reporterId: String,
}, { collection: 'issues' }); // explicitly target the 'issues' collection

const Issue = mongoose.model('Issue', issueSchema);

const apiRouter = express.Router();

apiRouter.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Get all issues (supports ?q=&urgency=&status=&category=&reporterId=)
apiRouter.get('/issues', async (req, res) => {
  try {
    const { q, urgency, status, category, reporterId } = req.query;
    const filter = {};
    if (urgency) filter.urgency = urgency;
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (reporterId) filter.reporterId = reporterId;

    let query = Issue.find(filter).sort({ createdAt: -1 });
    if (q) {
      const regex = new RegExp(q, 'i');
      query = query.find({ $or: [{ description: regex }, { locationText: regex }, { id: regex }] });
    }

    const issues = await query.exec();
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Update an issue by Mongo _id or custom `id` field
apiRouter.patch('/issues/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    let issue = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      issue = await Issue.findByIdAndUpdate(id, updates, { new: true });
    }
    if (!issue) {
      issue = await Issue.findOneAndUpdate({ id }, updates, { new: true });
    }
    if (!issue) return res.status(404).json({ message: 'Issue not found' });
    res.json(issue);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete an issue by Mongo _id or custom `id` field
apiRouter.delete('/issues/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let result = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      result = await Issue.findByIdAndDelete(id);
    }
    if (!result) {
      result = await Issue.findOneAndDelete({ id });
    }
    if (!result) return res.status(404).json({ message: 'Issue not found' });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Admin stats
apiRouter.get('/admin/stats', async (req, res) => {
  try {
    const all = await Issue.find().exec();
    const total = all.length;
    const resolved = all.filter((i) => i.status === 'Resolved' || i.status === 'RESOLVED' || i.status === 'resolved').length;
    const pending = all.filter((i) => i.status === 'Pending' || i.status === 'PENDING' || i.status === 'pending').length;
    const inProgress = all.filter((i) => i.status === 'In Progress' || i.status === 'IN_PROGRESS' || i.status === 'in_progress' || i.status === 'in progress').length;
    const byCategory = all.reduce((acc, i) => {
      acc[i.category] = (acc[i.category] || 0) + 1;
      return acc;
    }, {});
    res.json({ total, resolved, pending, inProgress, byCategory: Object.entries(byCategory).map(([name, value]) => ({ name, value })) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get single issue by numeric Mongo _id or by custom `id` field (e.g., ISSUE-1024)
apiRouter.get('/issues/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let issue = null;
    if (mongoose.Types.ObjectId.isValid(id)) {
      issue = await Issue.findById(id);
    }
    if (!issue) {
      issue = await Issue.findOne({ id });
    }
    if (!issue) return res.status(404).json({ message: 'Issue not found' });
    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create a new issue
apiRouter.post("/issues", async (req, res) => {
  try {
    const verdict = await validateImage(req.body.photoUrl);

    if (verdict.decision === "REJECT") {
      return res.status(400).json({
        error: "Image rejected",
        reason: verdict.reason,
      });
    }

    const issue = new Issue({
      ...req.body,
      aiVerdict: verdict.decision,
      id: `ISSUE-${Date.now()}`,
    });

    await issue.save();
    res.status(201).json(issue);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

app.use('/api', apiRouter);
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

console.log('Registered API routes under /api: GET /api/health, GET /api/issues, GET /api/issues/:id, POST /api/issues, PATCH /api/issues/:id, DELETE /api/issues/:id, GET /api/admin/stats');

// Serve built React frontend in unified single-server deployment
const frontendDistPath = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));