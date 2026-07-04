# EchoDocs AI 🎙️

> Transform any document into a premium AI audiobook.

## Features

- **Upload** PDF, DOCX, PPTX, TXT, JPG, PNG, WEBP (up to 100MB)
- **AI Processing** — text extraction, OCR for images, summarization, key points, Q&A, flashcards
- **Audio Generation** — 6 premium OpenAI TTS voices, multiple reading modes
- **Chat with Documents** — GPT-4o powered Q&A on your content
- **Translation** — 10+ languages before audio generation
- **Auth** — JWT + Google OAuth
- **Dark/Light Mode** — glassmorphism UI

## Quick Start

### 1. Clone & install

```bash
cd writeTospeack
cp .env.example .env
# Edit .env with your keys
npm install
```

### 2. Configure `.env`

```env
MONGODB_URI=mongodb://localhost:27017/echodocs
JWT_SECRET=your_secret_here
OPENAI_API_KEY=sk-your-openai-key
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-secret
SESSION_SECRET=your_session_secret
```

### 3. Run

```bash
# Development
npm run dev

# Production
npm start
```

Open http://localhost:5000

### Docker

```bash
docker-compose up -d
```

## Project Structure

```
├── client/                 # Frontend (HTML/CSS/JS)
│   ├── index.html          # Landing page
│   ├── pages/
│   │   ├── auth.html       # Login / Register
│   │   └── dashboard.html  # Main app dashboard
│   ├── styles/             # CSS files
│   └── scripts/            # JavaScript modules
├── server/
│   ├── controllers/        # Route handlers
│   ├── models/             # MongoDB schemas
│   ├── routes/             # Express routes
│   ├── services/           # AI, OCR, TTS, parsing
│   ├── middleware/         # Auth, upload, error handling
│   ├── uploads/            # Uploaded files
│   └── audio/              # Generated MP3s
├── server.js               # Express app entry point
├── Dockerfile
└── docker-compose.yml
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/register | Register |
| POST | /api/auth/login | Login |
| GET  | /api/auth/me | Current user |
| POST | /api/documents/upload | Upload file |
| GET  | /api/documents | List documents |
| GET  | /api/documents/:id | Get document |
| GET  | /api/documents/:id/status | Processing status |
| POST | /api/documents/:id/translate | Translate |
| POST | /api/documents/:id/explain | AI explanation |
| POST | /api/audio/:id/generate | Generate TTS audio |
| GET  | /api/audio/:id/files | List audio files |
| POST | /api/chat/:id | Chat with document |

## Tech Stack

- **Frontend** — HTML5, CSS3 (Glassmorphism), Vanilla JS ES6+
- **Backend** — Node.js, Express.js
- **Database** — MongoDB with Mongoose
- **AI** — OpenAI GPT-4o-mini (text), OpenAI TTS (audio)
- **OCR** — Tesseract.js
- **Parsing** — pdf-parse, mammoth, officeparser
- **Auth** — JWT + Passport.js Google OAuth
- **Upload** — Multer

## License

MIT
