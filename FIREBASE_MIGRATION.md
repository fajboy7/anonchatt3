# 🔥 Migrasi Database: MongoDB → Firebase Realtime Database

## ✅ Status Migrasi: SELESAI

Aplikasi AnonChat telah berhasil dimigrasikan dari MongoDB ke Firebase Realtime Database!

---

## 📊 Struktur Database Firebase

Database tersimpan di path: `/anonchat/`

```
/anonchat
  ├── /messages/{messageId}
  │   ├── username: string
  │   ├── message: string
  │   └── timestamp: number
  │
  ├── /users/{username}
  │   ├── username: string
  │   └── lastSeen: number (Unix timestamp)
  │
  ├── /pairing_queue/{username}
  │   ├── username: string
  │   ├── joinedAt: number
  │   ├── status: "waiting" | "paired"
  │   └── roomId: string (jika paired)
  │
  ├── /private_rooms/{roomId}
  │   ├── roomId: string (UUID)
  │   ├── users: array[string]
  │   ├── createdAt: number
  │   ├── lastActivity: number
  │   └── active: boolean
  │
  └── /private_messages/{roomId}/{messageId}
      ├── username: string
      ├── message: string
      └── timestamp: number
```

---

## 🔧 Perubahan Yang Dilakukan

### 1. **Dependencies Baru**
- ✅ Installed `firebase` package (v12.7.0)
- ✅ Created `/app/lib/firebase.js` untuk Firebase initialization

### 2. **Environment Variables** (`.env`)
```env
FIREBASE_API_KEY=AIzaSyAwta40fNgooZ2D-H7TSPALSW56-v-zCvA
FIREBASE_AUTH_DOMAIN=anonchat-24c1b.firebaseapp.com
FIREBASE_DATABASE_URL=https://anonchat-24c1b-default-rtdb.firebaseio.com
FIREBASE_PROJECT_ID=anonchat-24c1b
FIREBASE_STORAGE_BUCKET=anonchat-24c1b.firebasestorage.app
FIREBASE_MESSAGING_SENDER_ID=526366795704
FIREBASE_APP_ID=1:526366795704:web:733474bd44dad63fe1d14d
FIREBASE_MEASUREMENT_ID=G-F61KCDJV5Q
```

### 3. **API Route Changes** (`/app/app/api/[[...path]]/route.js`)
- ❌ Removed: MongoDB (`MongoClient`, `ObjectId`)
- ✅ Added: Firebase Realtime Database (`ref`, `push`, `set`, `get`, `query`, `update`, `remove`)
- ✅ All CRUD operations now use Firebase methods
- ✅ Maintained all existing API endpoints and functionality

---

## 🔑 Firebase Database Rules

Rules yang digunakan (sudah di-set di Firebase Console):

```json
{
  "rules": {
    "anonchat": {
      ".read": true,
      "messages": {
        ".write": true,
        ".indexOn": ["timestamp"]
      },
      "users": {
        ".write": true
      },
      "pairing_queue": {
        ".write": true
      },
      "private_rooms": {
        ".write": true
      },
      "private_messages": {
        "$roomId": {
          ".write": true,
          ".indexOn": ["timestamp"]
        }
      }
    }
  }
}
```

**⚠️ Security Note**: Rules ini memberikan public read/write access karena AnonChat adalah chat anonim. Untuk production yang lebih secure, pertimbangkan untuk:
- Tambah rate limiting
- Validasi data structure di rules
- Implement Firebase Authentication (optional)

---

## ✅ Fitur Yang Sudah Ditest

### 1. **Public Chat** ✅
- ✅ Kirim pesan public
- ✅ Ambil 100 pesan terakhir (sorted by timestamp)
- ✅ Profanity filter berfungsi
- ✅ Character limit (500 chars) berfungsi

### 2. **Online Users Tracking** ✅
- ✅ Heartbeat system berfungsi
- ✅ Count online users (last 5 minutes)

### 3. **Private Chat (Pairing)** ✅
- ✅ Join pairing queue
- ✅ Auto-pairing dengan user lain
- ✅ Create private room
- ✅ Kirim private message
- ✅ Ambil private messages
- ✅ Leave private chat

---

## 🚀 Cara Menjalankan

```bash
# Install dependencies (jika belum)
yarn install

# Development mode
yarn dev

# Production build
yarn build
yarn start
```

Server akan berjalan di: `http://localhost:3000`

---

## 📡 API Endpoints (Tidak Berubah)

Semua API endpoints tetap sama seperti sebelumnya:

### Public Chat
- `GET /api/messages` - Ambil pesan public
- `POST /api/messages` - Kirim pesan public

### Users
- `GET /api/users/online` - Jumlah user online
- `POST /api/users/heartbeat` - Update status online

### Private Chat
- `POST /api/pairing/join` - Join pairing queue
- `GET /api/pairing/status?username={username}` - Cek status pairing
- `POST /api/pairing/leave` - Leave private chat
- `GET /api/private-messages/{roomId}` - Ambil private messages
- `POST /api/private-messages/{roomId}` - Kirim private message
- `GET /api/room/{roomId}` - Get room info

---

## 🔗 Firebase Console

Akses Firebase Console untuk monitoring:
- **URL**: https://console.firebase.google.com/project/anonchat-24c1b
- **Realtime Database**: https://console.firebase.google.com/project/anonchat-24c1b/database

---

## 🎯 Keuntungan Migrasi ke Firebase

1. ✅ **Realtime Updates** - Firebase mendukung realtime listeners (optional upgrade)
2. ✅ **Scalability** - Auto-scaling tanpa setup server
3. ✅ **Free Tier** - Generous free quota (1GB storage, 10GB download/month)
4. ✅ **No Server Maintenance** - Fully managed database
5. ✅ **Global CDN** - Data served dari location terdekat user

---

## 📝 Next Steps (Optional Improvements)

1. **Realtime Listeners** - Upgrade frontend untuk pakai Firebase listeners instead of polling
2. **Security Rules** - Tambah validasi lebih ketat di Firebase Rules
3. **Rate Limiting** - Implement rate limiting untuk prevent spam
4. **Data Cleanup** - Schedule cleanup untuk data lama (messages > 24 hours)

---

## ❓ Troubleshooting

### Error: "Permission Denied"
- Pastikan Firebase Database Rules sudah di-publish
- Cek di Firebase Console → Realtime Database → Rules

### Error: "Index not defined"
- Pastikan `.indexOn` sudah ditambahkan untuk field `timestamp`
- Rules sudah include indexing untuk messages dan private_messages

### Data tidak muncul
- Cek Firebase Console → Realtime Database → Data
- Verify structure path: `/anonchat/...`

---

**Migrasi Selesai! 🎉**

Database Anda sekarang menggunakan Firebase Realtime Database dan semua fitur berfungsi dengan baik!
