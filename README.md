# COACH - Cybersecurity Observer & Analyzer for Code Health

A modern web application for scanning repositories for vulnerabilities and getting AI-powered fixes to enhance code security.

## Features

- Deep repository scanning for security vulnerabilities
- Security score calculation
- AI-powered fix recommendations
- PDF report generation
- Modern, responsive UI with cyber theme

## Tech Stack

- Next.js 14
- TypeScript
- Tailwind CSS
- shadcn/ui components
- jsPDF for report generation

## Development

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env.local` file with:
   ```
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

## Deployment on Vercel

1. Push your code to a Git repository (GitHub, GitLab, or Bitbucket)
2. Import the project in Vercel
3. Add the following environment variable in Vercel:
   - `NEXT_PUBLIC_API_URL`: Your backend API URL

## Environment Variables

- `NEXT_PUBLIC_API_URL`: The URL of your backend API (default: http://localhost:8000)

## Building for Production

```bash
npm run build
```

## Running in Production

```bash
npm start
```

## License

MIT
