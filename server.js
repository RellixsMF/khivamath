const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

const DB_FILE = '/data/database.json';

// DB mavjud bo'lmasa yaratish
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({
        courses: [], orders: [], lessons: []
    }, null, 2));
}

const readDB = () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
const writeDB = (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));

// ───── COURSES ─────
app.get('/api/courses', (req, res) => res.json(readDB().courses));

app.post('/api/courses', (req, res) => {
    const db = readDB();
    const { id, name, badge, price, icon, desc } = req.body;
    if (id) {
        const idx = db.courses.findIndex(c => c.id == id);
        if (idx !== -1) db.courses[idx] = { id: parseInt(id), name, badge, price, icon, desc };
    } else {
        db.courses.push({ id: Date.now(), name, badge, price, icon, desc });
    }
    writeDB(db);
    res.json({ success: true });
});

app.delete('/api/courses/:id', (req, res) => {
    const db = readDB();
    db.courses = db.courses.filter(c => c.id != req.params.id);
    writeDB(db);
    res.json({ success: true });
});

// ───── ORDERS ─────
app.get('/api/orders', (req, res) => res.json(readDB().orders));

// Yangi ariza — accessKey shu yerda yaratiladi va orders ga saqlanadi
app.post('/api/orders', (req, res) => {
    const db = readDB();
    if (!db.orders) db.orders = [];

    const { name, phone, tariff } = req.body;

    // Unikal kod yaratish
    let accessKey;
    do {
        accessKey = "KM-" + Math.floor(1000 + Math.random() * 9000);
    } while (db.orders.some(o => o.accessKey === accessKey));

    const newOrder = {
        id: Date.now(),
        name,
        phone,
        tariff,
        accessKey,           // ← Kod shu yerda, database.json/orders ichida
        status: 'Kutilmoqda',
        date: new Date().toLocaleString('uz-UZ')
    };

    db.orders.push(newOrder);
    writeDB(db);

    // Frontendga kodni qaytaramiz (o'quvchi ko'rsin)
    res.json({ success: true, accessKey });
});

// Orderning statusini o'zgartirish (admin)
app.post('/api/orders/status', (req, res) => {
    const db = readDB();
    const { id, status } = req.body;
    const idx = db.orders.findIndex(o => o.id == id);
    if (idx !== -1) {
        db.orders[idx].status = status;
        writeDB(db);
        res.json({ success: true });
    } else {
        res.status(404).json({ success: false, error: 'Topilmadi' });
    }
});

// ───── VERIFY ACCESS CODE ─────
// O'quvchi kod kiritganda shu endpoint tekshiradi
app.post('/api/verify-access', (req, res) => {
    const db = readDB();
    const { accessKey } = req.body;

    const order = db.orders.find(o => o.accessKey === accessKey);

    if (!order) {
        return res.json({ success: false, reason: 'not_found' });
    }
    if (order.status === 'Bloklangan') {
        return res.json({ success: false, reason: 'not_active', status: order.status });
    }
    if (order.status !== 'Faol') {
        return res.json({ success: false, reason: 'not_active', status: order.status });
    }

    res.json({ success: true, name: order.name });
});

// ───── LESSONS ─────
app.get('/api/lessons', (req, res) => {
    const db = readDB();
    res.json(db.lessons || []);
});

app.post('/api/lessons', (req, res) => {
    const db = readDB();
    if (!db.lessons) db.lessons = [];
    const { id, title, videoUrl, desc } = req.body;
    if (id) {
        const idx = db.lessons.findIndex(l => l.id == id);
        if (idx !== -1) db.lessons[idx] = { id: parseInt(id), title, videoUrl, desc };
    } else {
        db.lessons.push({ id: Date.now(), title, videoUrl, desc });
    }
    writeDB(db);
    res.json({ success: true });
});

app.delete('/api/lessons/:id', (req, res) => {
    const db = readDB();
    db.lessons = (db.lessons || []).filter(l => l.id != req.params.id);
    writeDB(db);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`✅ Server ishlamoqda: http://localhost:${PORT}`);
    console.log(`📁 Database: ${DB_FILE}`);
});
