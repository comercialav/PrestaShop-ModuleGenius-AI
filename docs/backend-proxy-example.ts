/**
 * =================================================================================
 * CRITICAL: THIS IS BACKEND CODE
 * =================================================================================
 *
 * This file is NOT part of the frontend application. It is an example of a
 * serverless function that must be deployed separately to a backend service
 * like Vercel or Netlify.
 *
 * WHY?
 * The frontend (your browser) cannot securely call the Resend API directly due to:
 * 1. CORS Policy: Browsers block requests to different domains for security.
 * 2. API Key Exposure: Your secret RESEND_API_KEY would be visible to anyone
 *    viewing your website's code, which is a major security risk.
 *
 * This code acts as a secure intermediary (a "proxy").
 *
 * Your frontend calls -> YOUR DEPLOYED FUNCTION (e.g., /api/send-email)
 * YOUR DEPLOYED FUNCTION (with secret key) calls -> Resend API
 *
 * =================================================================================
 *
 * How to use this file:
 * ---------------------
 * This is an example of a serverless function that acts as a secure proxy.
 * You cannot run this file directly in the frontend. Instead, you need to deploy it
 * as a backend service on a platform like Vercel, Netlify, or Google Cloud Functions.
 *
 * Deployment Steps (Example with Vercel):
 * 1. Create a new project on Vercel and link it to a Git repository.
 * 2. Create an `api` directory in your project's root.
 * 3. Place this file inside the `api` directory, named `send-email.ts`.
 *    The path will be `/api/send-email.ts`. Vercel automatically detects this.
 * 4. Set an Environment Variable in your Vercel project settings:
 *    - Name: RESEND_API_KEY
 *    - Value: your_secret_resend_api_key (e.g., re_ZpQj1cxN_KcyWGU2YF2TXBU6HhivYfuz2)
 * 5. Deploy your project.
 *
 * Your frontend application will now be able to make POST requests to
 * `/api/send-email` on your deployed Vercel URL, and this function will
 * securely handle the email sending.
 *
 */

// This is an example for a Vercel Edge Function environment.
// The types might differ slightly for other platforms (e.g., Netlify, Cloudflare).
export const config = {
  runtime: 'edge',
};

export default async function handler(request: Request) {
  console.log('--- New Request to /api/send-email ---');
  console.log(`DEBUG (Proxy): Received request at ${new Date().toISOString()}`);

  // We only accept POST requests
  if (request.method !== 'POST') {
    console.log(`DEBUG (Proxy): Denied non-POST request (method: ${request.method})`);
    return new Response(JSON.stringify({ message: 'Method Not Allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  console.log('DEBUG (Proxy): Request method is POST, proceeding.');

  // Retrieve the secret API key from environment variables on the server.
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    console.error('DEBUG (Proxy) FATAL: RESEND_API_KEY environment variable not found.');
    return new Response(JSON.stringify({ message: 'Server configuration error: API key not set.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  console.log('DEBUG (Proxy): RESEND_API_KEY found.');

  try {
    console.log('DEBUG (Proxy): Attempting to parse JSON body from frontend request.');
    const frontendPayload = await request.json();
    console.log('DEBUG (Proxy): Successfully parsed frontend JSON body.');

    // Construct the payload for the real Resend API
    const resendPayload = {
      from: 'PrestaShop ModuleGenius <onboarding@resend.dev>',
      ...frontendPayload, // includes to, subject, html, attachments from our frontend
    };
    console.log(`DEBUG (Proxy): Constructed payload for Resend. Sending to: ${resendPayload.to.join(', ')}`);

    console.log('DEBUG (Proxy): Sending request to https://api.resend.com/emails');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(resendPayload),
    });
    console.log(`DEBUG (Proxy): Received response from Resend with status: ${response.status}`);

    const data = await response.json();

    if (!response.ok) {
        console.error('DEBUG (Proxy): Resend API returned an error.', data);
        // Forward the error from Resend to our frontend for better debugging
        return new Response(JSON.stringify(data), {
            status: response.status,
            headers: { 'Content-Type': 'application/json' },
        });
    }

    console.log('DEBUG (Proxy): Resend API call successful. Sending success response back to frontend.');
    // Send a success response back to our frontend
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred.';
    console.error(`DEBUG (Proxy): An unexpected error occurred in the proxy handler: ${errorMessage}`);
    return new Response(JSON.stringify({ message: `Proxy handler error: ${errorMessage}` }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}