const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { validateImage, warmupMLService } = require('./ai/imageValidator');
const {
  isCloudinaryConfigured,
  uploadIssueImage,
  deleteCloudinaryImage,
} = require('./services/cloudinary');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Handle malformed JSON or oversized payloads cleanly
app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      message: 'Image upload is too large. Please choose a smaller photo (under 10 MB).',
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Invalid JSON request body.' });
  }
  return next(err);
});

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

// ---------------- Auth Helpers (zero extra dependencies) ----------------
const AUTH_SECRET =
  process.env.AUTH_SECRET || crypto.createHash('sha256').update(MONGO_URI).digest('hex');

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(String(password), salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

function createAuthToken(payload) {
  const body = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + TOKEN_TTL_MS })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function serializeUser(userDoc) {
  return {
    id: String(userDoc._id),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role || 'user',
    title: userDoc.title || '',
  };
}

function parseCoordinates(location, locationText) {
  // Prefer explicit numeric location object
  if (
    location &&
    typeof location === 'object' &&
    location.lat !== undefined &&
    location.lng !== undefined &&
    location.lat !== '' &&
    location.lng !== ''
  ) {
    const lat = Number(location.lat);
    const lng = Number(location.lng);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    ) {
      return {
        lat,
        lng,
        formatted: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
      };
    }
  }

  // Strictly parse "lat, lng" numeric text only (reject arbitrary text)
  if (typeof locationText === 'string') {
    const trimmed = locationText.trim();
    const match = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180
      ) {
        return {
          lat,
          lng,
          formatted: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        };
      }
    }
  }

  return null;
}

// ---------------- Schemas ----------------
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    title: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: 'users' }
);

const User = mongoose.model('User', userSchema);

const issueSchema = new mongoose.Schema(
  {
    id: { type: String, index: true, unique: true, sparse: true },
    category: String,
    urgency: String,
    status: { type: String, default: 'pending' },
    locationText: String,
    location: {
      lat: Number,
      lng: Number,
    },
    description: String,
    photoUrl: String,
    photoUrls: { type: [String], default: [] },
    cloudinaryPublicId: { type: String, default: '' },
    cloudinaryPublicIds: { type: [String], default: [] },
    createdAt: { type: Date, default: Date.now },
    aiVerdict: String,
    department: String,
    reporterId: { type: String, index: true },
    reporterName: { type: String, default: '' },
    reporterEmail: { type: String, default: '' },
  },
  { collection: 'issues' }
);

const MAX_ISSUE_PHOTOS = 6;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildFlexibleMatchRegex(value) {
  // Matches case-insensitively and treats spaces, hyphens, and underscores interchangeably
  // e.g. "in_progress" matches "IN_PROGRESS", "in progress", "In Progress"
  // e.g. "streetlight" matches "STREETLIGHT", "street light", "Street Light"
  const compact = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
  if (!compact) return null;
  const pattern = compact
    .split('')
    .map((ch) => escapeRegex(ch))
    .join('[\\s_-]*');
  return new RegExp(`^${pattern}$`, 'i');
}

function getStoredPhotoPairs(issue) {
  const urls = Array.isArray(issue.photoUrls) && issue.photoUrls.length > 0
    ? issue.photoUrls
    : issue.photoUrl
      ? [issue.photoUrl]
      : [];
  const ids = Array.isArray(issue.cloudinaryPublicIds) && issue.cloudinaryPublicIds.length > 0
    ? issue.cloudinaryPublicIds
    : issue.cloudinaryPublicId
      ? [issue.cloudinaryPublicId]
      : [];
  return urls.map((url, idx) => ({ url, publicId: ids[idx] || '' }));
}

const Issue = mongoose.model('Issue', issueSchema);

// Seed or repair default admin account on startup
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@civicfix.com').toLowerCase().trim();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

mongoose.connection.once('open', async () => {
  try {
    const existingAdmin = await User.findOne({ email: ADMIN_EMAIL });
    if (!existingAdmin) {
      await User.create({
        name: 'Alex Rivera',
        email: ADMIN_EMAIL,
        passwordHash: hashPassword(ADMIN_PASSWORD),
        role: 'admin',
        title: 'Senior Coordinator',
      });
      console.log(`Seeded admin account: ${ADMIN_EMAIL}`);
    } else if (
      !existingAdmin.passwordHash ||
      !existingAdmin.passwordHash.includes(':') ||
      existingAdmin.role !== 'admin' ||
      (process.env.ADMIN_PASSWORD && !verifyPassword(ADMIN_PASSWORD, existingAdmin.passwordHash))
    ) {
      // Repair legacy/incomplete admin records or sync explicit ADMIN_PASSWORD env override
      existingAdmin.passwordHash = hashPassword(ADMIN_PASSWORD);
      existingAdmin.role = 'admin';
      if (!existingAdmin.name) existingAdmin.name = 'Alex Rivera';
      if (!existingAdmin.title) existingAdmin.title = 'Senior Coordinator';
      await existingAdmin.save();
      console.log(`Updated admin credentials for: ${ADMIN_EMAIL}`);
    }
  } catch (err) {
    console.warn('Could not seed/verify admin account:', err.message);
  }
});

// ---------------- Auth Middleware ----------------
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const payload = verifyAuthToken(token);
    if (!payload) {
      return res.status(401).json({ message: 'Please log in to continue.' });
    }
    const user = await User.findById(payload.sub);
    if (!user) {
      return res.status(401).json({ message: 'Account not found. Please log in again.' });
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session. Please log in again.' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required.' });
  }
  next();
}

async function findIssueByAnyId(id) {
  let issue = null;
  if (mongoose.Types.ObjectId.isValid(id)) {
    issue = await Issue.findById(id);
  }
  if (!issue) {
    issue = await Issue.findOne({ id });
  }
  return issue;
}

const apiRouter = express.Router();

apiRouter.get('/health', (req, res) => {
  warmupMLService();
  res.json({
    status: 'ok',
    cloudinaryConfigured: isCloudinaryConfigured(),
  });
});

// ---------------- Auth Routes ----------------
apiRouter.post('/auth/register', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (name.length < 2) {
      return res.status(400).json({ message: 'Please enter your full name (at least 2 characters).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({
        message: 'An account with this email already exists. Please log in instead.',
      });
    }

    const user = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
      role: 'user',
    });

    const publicUser = serializeUser(user);
    const token = createAuthToken({ sub: publicUser.id, email: publicUser.email, role: publicUser.role });
    res.status(201).json({ token, user: publicUser });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    res.status(500).json({ message: err.message || 'Registration failed.' });
  }
});

apiRouter.post('/auth/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'No account found for this email. Please sign up first.' });
    }

    if (!verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Incorrect password. Please try again.' });
    }

    const publicUser = serializeUser(user);
    const token = createAuthToken({ sub: publicUser.id, email: publicUser.email, role: publicUser.role });
    res.json({ token, user: publicUser });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Login failed.' });
  }
});

apiRouter.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: serializeUser(req.user) });
});

// ---------------- Public Summary Stats ----------------
apiRouter.get('/stats', async (req, res) => {
  try {
    const all = await Issue.find({}, { status: 1 }).exec();
    const total = all.length;
    const resolved = all.filter((i) => String(i.status || '').toLowerCase() === 'resolved').length;
    const pending = all.filter((i) => String(i.status || '').toLowerCase() === 'pending').length;
    const inProgress = all.filter((i) => {
      const s = String(i.status || '').toLowerCase();
      return s === 'in progress' || s === 'in_progress';
    }).length;
    res.json({ total, resolved, pending, inProgress });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---------------- Admin Stats (admin only) ----------------
apiRouter.get('/admin/stats', requireAuth, requireAdmin, async (req, res) => {
  try {
    const all = await Issue.find().exec();
    const total = all.length;
    const resolved = all.filter((i) => String(i.status || '').toLowerCase() === 'resolved').length;
    const pending = all.filter((i) => String(i.status || '').toLowerCase() === 'pending').length;
    const inProgress = all.filter((i) => {
      const s = String(i.status || '').toLowerCase();
      return s === 'in progress' || s === 'in_progress';
    }).length;
    const byCategory = all.reduce((acc, i) => {
      acc[i.category] = (acc[i.category] || 0) + 1;
      return acc;
    }, {});
    res.json({
      total,
      resolved,
      pending,
      inProgress,
      byCategory: Object.entries(byCategory).map(([name, value]) => ({ name, value })),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---------------- Issues Routes ----------------
// Public list of issues (supports case-insensitive ?q=&urgency=&status=&category=&reporterId=)
apiRouter.get('/issues', async (req, res) => {
  try {
    const { q, urgency, status, category, reporterId } = req.query;
    const filter = {};
    if (urgency) {
      const rx = buildFlexibleMatchRegex(urgency);
      if (rx) filter.urgency = rx;
    }
    if (status) {
      const rx = buildFlexibleMatchRegex(status);
      if (rx) filter.status = rx;
    }
    if (category) {
      const rx = buildFlexibleMatchRegex(category);
      if (rx) filter.category = rx;
    }
    if (reporterId) filter.reporterId = reporterId;

    let query = Issue.find(filter).sort({ createdAt: -1 });
    if (q) {
      const regex = new RegExp(escapeRegex(q.trim()), 'i');
      query = query.find({
        $or: [{ description: regex }, { locationText: regex }, { id: regex }, { category: regex }],
      });
    }

    const issues = await query.exec();
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Current logged-in user's complaints only
apiRouter.get('/issues/mine', requireAuth, async (req, res) => {
  try {
    const userId = String(req.user._id);
    const issues = await Issue.find({ reporterId: userId }).sort({ createdAt: -1 }).exec();
    res.json(issues);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get single issue
apiRouter.get('/issues/:id', async (req, res) => {
  try {
    const issue = await findIssueByAnyId(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found' });
    res.json(issue);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create a new issue (logged-in users only, valid coordinates, multiple Cloudinary photos)
apiRouter.post('/issues', requireAuth, async (req, res) => {
  try {
    const description = String(req.body?.description || '').trim();
    if (!description) {
      return res.status(400).json({ message: 'Please provide a description of the issue.' });
    }

    const coords = parseCoordinates(req.body?.location, req.body?.locationText);
    if (!coords) {
      return res.status(400).json({
        message: 'Valid GPS coordinates are required (format: latitude, longitude — e.g. 17.385000, 78.486700).',
      });
    }

    const incomingPhotos = Array.isArray(req.body?.photoUrls) && req.body.photoUrls.length > 0
      ? req.body.photoUrls.filter(Boolean)
      : req.body?.photoUrl
        ? [req.body.photoUrl]
        : [];

    if (incomingPhotos.length === 0) {
      return res.status(400).json({ message: 'Please attach at least one photo of the civic issue.' });
    }
    if (incomingPhotos.length > MAX_ISSUE_PHOTOS) {
      return res.status(400).json({ message: `You can upload up to ${MAX_ISSUE_PHOTOS} photos per issue.` });
    }

    // Validate each photo via ML service
    const verdicts = [];
    for (let idx = 0; idx < incomingPhotos.length; idx += 1) {
      const verdict = await validateImage(incomingPhotos[idx]);
      if (verdict.decision === 'REJECT') {
        return res.status(400).json({
          error: `Photo #${idx + 1} rejected`,
          reason: verdict.reason,
        });
      }
      verdicts.push(verdict.decision);
    }

    const combinedVerdict = verdicts.includes('MANUAL_REVIEW')
      ? 'MANUAL_REVIEW'
      : verdicts[0] || 'MANUAL_REVIEW';

    if (!isCloudinaryConfigured()) {
      return res.status(500).json({
        message: 'Image storage (Cloudinary) is not configured on the server. Set CLOUDINARY_URL in backend/.env.',
      });
    }

    const issueId = `ISSUE-${Date.now()}`;
    const createdAt = new Date();
    const category = String(req.body?.category || 'other').trim();

    const uploadedUrls = [];
    const uploadedPublicIds = [];

    try {
      for (let idx = 0; idx < incomingPhotos.length; idx += 1) {
        const uploaded = await uploadIssueImage({
          photoDataUrl: incomingPhotos[idx],
          category,
          issueId,
          createdAt,
          index: incomingPhotos.length > 1 ? idx + 1 : undefined,
        });
        uploadedUrls.push(uploaded.url);
        uploadedPublicIds.push(uploaded.publicId);
      }
    } catch (uploadErr) {
      // Clean up any already-uploaded images from this failed submission
      await Promise.all(uploadedPublicIds.map((pid) => deleteCloudinaryImage(pid)));
      console.error('Cloudinary upload failed:', uploadErr.response?.data || uploadErr.message);
      return res.status(502).json({
        message: 'Failed to upload image(s) to Cloudinary. Please try again.',
      });
    }

    const issue = new Issue({
      id: issueId,
      category,
      urgency: String(req.body?.urgency || 'Medium').trim(),
      status: 'pending',
      locationText: coords.formatted,
      location: { lat: coords.lat, lng: coords.lng },
      description,
      photoUrl: uploadedUrls[0],
      photoUrls: uploadedUrls,
      cloudinaryPublicId: uploadedPublicIds[0],
      cloudinaryPublicIds: uploadedPublicIds,
      aiVerdict: combinedVerdict,
      department: String(req.body?.department || '').trim(),
      reporterId: String(req.user._id),
      reporterName: req.user.name,
      reporterEmail: req.user.email,
      createdAt,
    });

    await issue.save();
    res.status(201).json(issue);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update an issue (admins can update any field; users can only update their own complaint + photos)
apiRouter.patch('/issues/:id', requireAuth, async (req, res) => {
  try {
    const issue = await findIssueByAnyId(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found' });

    const isOwner = String(issue.reporterId) === String(req.user._id);
    const isAdminUser = req.user.role === 'admin';

    if (!isAdminUser && !isOwner) {
      return res.status(403).json({
        message: 'You can only modify your own complaints.',
      });
    }

    const allowedFields = isAdminUser
      ? ['status', 'urgency', 'category', 'description', 'department']
      : ['urgency', 'category', 'description', 'department'];

    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        issue[field] = String(req.body[field]).trim();
      }
    }

    if (req.body?.location !== undefined || req.body?.locationText !== undefined) {
      const coords = parseCoordinates(req.body?.location, req.body?.locationText);
      if (!coords) {
        return res.status(400).json({
          message: 'Valid GPS coordinates are required (latitude, longitude).',
        });
      }
      issue.location = { lat: coords.lat, lng: coords.lng };
      issue.locationText = coords.formatted;
    }

    // Handle photo additions / removals during edit
    const removedUrls = Array.isArray(req.body?.removedPhotoUrls) ? req.body.removedPhotoUrls : [];
    const newPhotos = Array.isArray(req.body?.newPhotos) ? req.body.newPhotos.filter(Boolean) : [];

    if (removedUrls.length > 0 || newPhotos.length > 0) {
      let pairs = getStoredPhotoPairs(issue);
      const removedSet = new Set(removedUrls);
      const toDelete = pairs.filter((p) => removedSet.has(p.url));
      pairs = pairs.filter((p) => !removedSet.has(p.url));

      if (pairs.length + newPhotos.length === 0) {
        return res.status(400).json({
          message: 'At least one photo is required on a complaint.',
        });
      }
      if (pairs.length + newPhotos.length > MAX_ISSUE_PHOTOS) {
        return res.status(400).json({
          message: `You can keep up to ${MAX_ISSUE_PHOTOS} photos per complaint.`,
        });
      }

      if (newPhotos.length > 0) {
        if (!isCloudinaryConfigured()) {
          return res.status(500).json({
            message: 'Image storage (Cloudinary) is not configured on the server.',
          });
        }
        for (let idx = 0; idx < newPhotos.length; idx += 1) {
          const verdict = await validateImage(newPhotos[idx]);
          if (verdict.decision === 'REJECT') {
            return res.status(400).json({
              error: `New photo #${idx + 1} rejected`,
              reason: verdict.reason,
            });
          }
        }
        const newlyUploaded = [];
        try {
          const stamp = Date.now();
          for (let idx = 0; idx < newPhotos.length; idx += 1) {
            const uploaded = await uploadIssueImage({
              photoDataUrl: newPhotos[idx],
              category: issue.category,
              issueId: `${issue.id || issue._id}-${stamp}`,
              createdAt: issue.createdAt,
              index: newPhotos.length > 1 ? idx + 1 : undefined,
            });
            newlyUploaded.push(uploaded);
          }
        } catch (uploadErr) {
          await Promise.all(newlyUploaded.map((u) => deleteCloudinaryImage(u.publicId)));
          return res.status(502).json({
            message: 'Failed to upload updated photo(s) to Cloudinary.',
          });
        }
        for (const u of newlyUploaded) {
          pairs.push({ url: u.url, publicId: u.publicId });
        }
      }

      // Delete removed photos from Cloudinary
      await Promise.all(
        toDelete
          .map((p) => p.publicId)
          .filter(Boolean)
          .map((pid) => deleteCloudinaryImage(pid))
      );

      issue.photoUrls = pairs.map((p) => p.url);
      issue.cloudinaryPublicIds = pairs.map((p) => p.publicId);
      issue.photoUrl = pairs[0]?.url || '';
      issue.cloudinaryPublicId = pairs[0]?.publicId || '';
    }

    await issue.save();
    res.json(issue);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete an issue (admins can delete any; normal users can only delete their own)
apiRouter.delete('/issues/:id', requireAuth, async (req, res) => {
  try {
    const issue = await findIssueByAnyId(req.params.id);
    if (!issue) return res.status(404).json({ message: 'Issue not found' });

    const isOwner = String(issue.reporterId) === String(req.user._id);
    const isAdminUser = req.user.role === 'admin';

    if (!isAdminUser && !isOwner) {
      return res.status(403).json({
        message: 'You can only delete your own complaints.',
      });
    }

    const publicIds = new Set(
      [
        ...(Array.isArray(issue.cloudinaryPublicIds) ? issue.cloudinaryPublicIds : []),
        issue.cloudinaryPublicId,
      ].filter(Boolean)
    );

    await Issue.deleteOne({ _id: issue._id });

    await Promise.all([...publicIds].map((pid) => deleteCloudinaryImage(pid)));

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.use('/api', apiRouter);
app.use('/api', (req, res) => {
  res.status(404).json({ message: 'API route not found' });
});

console.log(
  'Registered API routes under /api: GET /api/health, GET /api/stats, POST /api/auth/register, POST /api/auth/login, GET /api/auth/me, GET /api/issues, GET /api/issues/mine, GET /api/issues/:id, POST /api/issues, PATCH /api/issues/:id, DELETE /api/issues/:id, GET /api/admin/stats'
);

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
app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
  warmupMLService();
});
