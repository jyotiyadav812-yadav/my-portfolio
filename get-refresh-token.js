const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const envPath = path.join(__dirname, '.env');

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error('Error: .env.local not found at', filePath);
    process.exit(1);
  }
  const env = {};
  fs.readFileSync(filePath, 'utf-8')
    .split('\n')
    .forEach((line) => {
      line = line.trim();
      if (!line || line.startsWith('#')) return;
      const eq = line.indexOf('=');
      if (eq === -1) return;
      env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
    });
  return env;
}

const env = loadEnv(envPath);
const clientId = env.BLOGGER_CLIENT_ID;
const clientSecret = env.BLOGGER_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error('Error: Set BLOGGER_CLIENT_ID and BLOGGER_CLIENT_SECRET in .env.local first.');
  process.exit(1);
}

// NOTE: If your OAuth client is "Web application" type, add this URI to
// Google Cloud Console > Authorized redirect URIs before running this script.
const REDIRECT_URI = 'https://ytifshsbiqtntgjshqpm.supabase.co/functions/v1/blogger-callback';

const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);
const SCOPES = ['https://www.googleapis.com/auth/blogger'];

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: SCOPES,
  prompt: 'consent',
});

console.log('\n=== STEP 1: Authorization URL ===');
console.log(authUrl);
console.log('\nOpen the URL above in your browser, sign in, and authorize Blogger access.');
console.log('You will be redirected with a `code` in the URL. Copy that code.\n');
console.log('=== STEP 2: Paste the authorization code below ===');

const code = process.argv[2];
if (!code) {
  console.log('\nUsage: node get-refresh-token.js <authorization_code>');
  console.log('Open the URL above, authorize, copy the `code` from the redirect URL, then run:');
  console.log('  node get-refresh-token.js <code_here>\n');
  process.exit(0);
}

(async () => {
  try {
    const { tokens } = await oauth2Client.getToken(code);
    if (!tokens.refresh_token) {
      console.error('No refresh token returned. Make sure prompt=consent was used and you re-authorized.');
      process.exit(1);
    }
    console.log('\n=== Refresh Token (copy and save securely) ===');
    console.log(tokens.refresh_token);
    console.log('\nSave this value. Never commit it to Git or share it.');
  } catch (err) {
    console.error('Error exchanging code for tokens:', err.message);
    process.exit(1);
  }
});
