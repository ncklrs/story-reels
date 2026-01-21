# NextAuth Setup Guide

This project uses NextAuth v5 for authentication with credentials (email/password) provider.

## Quick Start

### 1. Environment Variables

Add these required variables to your `.env.local` file:

```bash
# NextAuth Configuration
NEXTAUTH_SECRET=HpQCpgY9pDUJAm4KCOERT/feL1/VbWxRj5kjC+TbiDo=
NEXTAUTH_URL=http://localhost:3000
```

**Important**: The `NEXTAUTH_SECRET` above is an example. Generate your own secure secret:

```bash
openssl rand -base64 32
```

In production, set `NEXTAUTH_URL` to your actual domain (e.g., `https://yourdomain.com`).

### 2. Database Migration

Once your database is configured and running, create the NextAuth tables:

```bash
npx prisma migrate dev --name add_nextauth
```

This creates the following tables:
- `users` - User accounts
- `accounts` - OAuth provider accounts (for future OAuth providers)
- `sessions` - User sessions
- `verification_tokens` - Email verification tokens

### 3. Generate Prisma Client

After migration, regenerate the Prisma client:

```bash
npx prisma generate
```

### 4. Test Authentication

Start your development server:

```bash
npm run dev
```

Visit http://localhost:3000 and test:
1. Click "Sign Up" to create a new account
2. Sign in with your credentials
3. Your session should persist across page refreshes

## Implementation Details

### Authentication Flow

1. **Sign Up** (`/api/auth/register`):
   - Validates email format and password strength (min 8 chars)
   - Checks for duplicate emails
   - Hashes password with bcrypt (12 rounds)
   - Creates user in database
   - Auto-signs in the new user

2. **Sign In**:
   - NextAuth credentials provider validates email/password
   - Creates JWT session token
   - Session stored in HTTP-only cookie

3. **Session Management**:
   - JWT strategy (no database sessions by default)
   - User ID included in token for API access
   - Session accessible via `useSession()` hook

### Key Files

- `lib/auth.config.ts` - NextAuth configuration
- `auth.ts` - NextAuth initialization
- `src/app/api/auth/[...nextauth]/route.ts` - Auth API routes
- `src/app/api/auth/register/route.ts` - Registration endpoint
- `lib/authHelpers.ts` - Helper functions for auth operations
- `types/next-auth.d.ts` - TypeScript type extensions

### Components Updated

- `AuthModal.tsx` - Sign in/up modal with real authentication
- `StoryboardEditor.tsx` - Uses `useSession()` for user state
- `Providers.tsx` - Wraps app with `SessionProvider`

### API Routes

Protected routes can get the authenticated user:

```typescript
import { getUserIdFromSession } from '@/lib/auth';

export async function POST(request: NextRequest) {
  const userId = await getUserIdFromSession();

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Use userId for database operations
}
```

### Guest Mode

The application still supports guest mode:
- Video jobs have optional `userId` field
- Guests can generate videos without signing in
- Storyboards without userId are considered guest storyboards

## Database Schema

### User Model

```prisma
model User {
  id            String    @id @default(uuid())
  name          String?
  email         String    @unique
  emailVerified DateTime?
  image         String?
  password      String?   // For credentials provider
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  accounts      Account[]
  sessions      Session[]
  storyboards   Storyboard[]
  apiKeys       UserApiKey[]
  videoJobs     VideoJob[]

  @@map("users")
}
```

### Relationships

- `VideoJob.userId` - Optional foreign key to User (allows guest usage)
- `Storyboard.userId` - Optional foreign key to User
- `UserApiKey.userId` - Required foreign key to User (API keys require account)

## Security Features

- Passwords hashed with bcrypt (12 rounds)
- HTTP-only cookies prevent XSS attacks
- JWT tokens include user ID only (minimal data)
- Session secret required in production
- Email validation on registration
- Password strength requirements (min 8 chars)

## Adding OAuth Providers (Future)

NextAuth supports Google, GitHub, etc. To add:

1. Install provider package:
```bash
npm install @auth/google
```

2. Update `lib/auth.config.ts`:
```typescript
import Google from '@auth/google';

providers: [
  Google({
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  }),
  CredentialsProvider({ ... }),
],
```

3. Add environment variables:
```bash
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

## Troubleshooting

### "NEXTAUTH_SECRET not set" warning

Add `NEXTAUTH_SECRET` to your `.env.local`:
```bash
NEXTAUTH_SECRET=$(openssl rand -base64 32)
```

### Database connection issues

Ensure your `DATABASE_URL` is set correctly in `.env.local`:
```bash
DATABASE_URL="postgresql://user:password@localhost:5432/database"
```

### TypeScript errors

Regenerate Prisma client after schema changes:
```bash
npx prisma generate
```

### Session not persisting

1. Check NEXTAUTH_URL matches your current URL
2. Clear browser cookies and localStorage
3. Restart dev server

## Production Deployment

### Environment Variables

Set these in your production environment:

```bash
NEXTAUTH_SECRET=<generate-new-secret>
NEXTAUTH_URL=https://yourdomain.com
DATABASE_URL=<production-database-url>
```

### Database

Run migrations on production database:
```bash
npx prisma migrate deploy
```

### Security Checklist

- [ ] Generate new NEXTAUTH_SECRET for production
- [ ] Use HTTPS in production (required for secure cookies)
- [ ] Set proper CORS policies
- [ ] Enable email verification (future enhancement)
- [ ] Add rate limiting to auth endpoints
- [ ] Monitor failed login attempts
- [ ] Set up database backups

## Next Steps

Potential enhancements:
1. Email verification for new accounts
2. Password reset functionality
3. OAuth providers (Google, GitHub)
4. Two-factor authentication
5. Session management dashboard
6. Account settings page
