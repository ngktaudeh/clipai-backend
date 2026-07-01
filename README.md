# 🎬 ClipAI — AI Video Repurposing

Ubah video panjang jadi klip viral pendek otomatis dengan AI. Upload video atau tempel link YouTube, dan AI akan menemukan momen terbaik, memotong, menambah subtitle, dan memberi skor virality.

## 🏗️ Struktur Project

```
├── clipai-frontend/     # React + Vite + Tailwind CSS (port 3000)
│   └── src/
│       ├── components/  # 14 reusable components
│       ├── data/        # Sample data & default configs
│       ├── lib/api.js   # API client functions
│       └── App.jsx      # Root state + handlers
│
├── clipai-backend/      # Node.js + Express API (port 4000)
│   └── src/
│       ├── routes/      # upload, status, clips
│       ├── services/    # whisper, gemini, ffmpeg, subtitle
│       ├── jobs/        # job queue (in-memory)
│       ├── middleware/   # file upload, error handling
│       ├── config/      # env config
│       └── utils/       # logger, time formatter
```

## 🚀 Quick Start

### Prasyarat
- **Node.js** 18+
- **FFmpeg** terinstall di sistem (`ffmpeg -version`)
- **API Keys:**
  - [Groq API Key](https://console.groq.com/keys) untuk Whisper transcription
  - [Google Gemini API Key](https://aistudio.google.com/app/apikey) untuk AI analysis

### 1. Setup Backend

```bash
cd clipai-backend
cp .env.example .env
```

Edit `.env` — isi API keys:
```env
GROQ_API_KEY=gsk_your_key_here
GEMINI_API_KEY=your_key_here
```

```bash
npm install
npm run dev
# → Backend running on http://localhost:4000
```

### 2. Setup Frontend

```bash
cd clipai-frontend
npm install
npm run dev
# → Frontend running on http://localhost:3000
```

Buka browser ke `http://localhost:3000`

### 3. Test

1. Klik tab **"Tempel Link"** — paste URL YouTube/TikTok (coming soon)
2. Klik tab **"Upload File"** — drag & drop file video (mp4/mov/avi/mkv)
3. Progress indicator akan muncul dengan 6 step real-time:
   `Upload → Extract Audio → Transcribe → Analyze → Processing → Done`
4. Klip hasil akan muncul di grid dengan thumbnail, AI score, caption, dan tombol download

## 🔗 API Contract

### POST /api/upload
Upload video file (multipart) atau URL (JSON)

**File mode (multipart/form-data):**
```bash
curl -F "video=@video.mp4" http://localhost:4000/api/upload
```

**URL mode (JSON):**
```bash
curl -X POST http://localhost:4000/api/upload \
  -H "Content-Type: application/json" \
  -d '{"url":"https://youtube.com/watch?v=xxx","platform":"youtube"}'
```

**Response:** `{ "jobId": "uuid-v4" }`

### GET /api/status/:jobId
Poll progress — response langsung bisa dipakai oleh ProgressIndicator + ClipGrid:

```json
{
  "currentStep": 2,
  "status": "processing",
  "progress": "Mentranskrip audio dengan AI...",
  "clips": null,
  "error": null
}
```

Saat selesai:
```json
{
  "currentStep": 5,
  "status": "done",
  "progress": "Selesai!",
  "clips": [
    {
      "id": "jobId_0",
      "title": "Judul klip dari AI",
      "duration": "0:36",
      "score": 82,
      "status": "ready",
      "source": "local",
      "sourceLabel": "Upload File",
      "caption": "Kata kunci <span class=\"highlight\">PENTING</span>",
      "thumbnail": "/api/clips/thumbnail/jobId_0",
      "hook": 88,
      "trend": 75,
      "visual": 80,
      "audio": 85,
      "aspectRatio": "9:16"
    }
  ]
}
```

### GET /api/clips/:id/download
Stream download file video klip yang sudah diproses (dengan subtitle diburn).

### GET /api/clips
List semua klip dari semua job (optional query `?status=ready`).

## 🔄 Alur Proses Backend

```
1. Upload Video (currentStep: 0)
       ↓
2. FFmpeg extract audio → .mp3 (currentStep: 1)
       ↓
3. Groq Whisper large-v3 → transkrip + timestamp (currentStep: 2)
       ↓
4. Gemini 2.5 Flash → analisa 3-5 segmen terbaik (currentStep: 3)
       ↓
5. Untuk setiap segmen:
   a. FFmpeg potong video sesuai start/end
   b. Generate .srt dari transkrip yang cocok
   c. Burn subtitle ke video (white text, dark bg)
   d. Generate thumbnail (400x720)
   e. Hitung overall score (rata-rata hook+trend+visual+audio)
   (currentStep: 4)
       ↓
6. Selesai — clips siap ditampilkan (currentStep: 5)
```

## 🛠️ Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, Vite 5, Tailwind CSS 3 |
| Backend | Node.js, Express 4 |
| Transcription | Groq API (whisper-large-v3) |
| AI Analysis | Google Gemini 2.5 Flash |
| Video Processing | FFmpeg (fluent-ffmpeg) |
| Job Tracking | In-memory Map (MVP) |

## 📝 Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GROQ_API_KEY` | ✅ | — | Groq API key untuk Whisper |
| `GEMINI_API_KEY` | ✅ | — | Google Gemini API key |
| `PORT` | ❌ | `4000` | Backend port |
| `CORS_ORIGIN` | ❌ | `http://localhost:3000` | Frontend origin |
| `MAX_FILE_SIZE` | ❌ | `524288000` (500MB) | Max upload size |

## 🚧 Roadmap

- [x] File upload + processing pipeline
- [x] Real-time progress polling
- [x] AI transcription (Groq Whisper)
- [x] AI segment analysis (Gemini)
- [x] FFmpeg cut + subtitle burn
- [x] Thumbnail generation
- [x] Clip download
- [ ] YouTube/TikTok URL download (yt-dlp integration)
- [ ] Database persistence (PostgreSQL/SQLite)
- [ ] WebSocket/SSE instead of polling
- [ ] User auth + multi-user
- [ ] Batch processing
- [ ] Custom subtitle styles
