import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();

  const args = process.argv.slice(2);
  let portArg = 3000;
  let hostArg = "0.0.0.0";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--port' && args[i + 1]) {
      portArg = parseInt(args[i + 1], 10) || 3000;
      i++;
    } else if (args[i] === '--host' && args[i + 1]) {
      hostArg = args[i + 1];
      i++;
    }
  }

  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : portArg;
  const HOST = hostArg;

  app.use(express.json({ limit: '10mb' }));

  // Security Headers Middleware
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  // API Route for updating Supabase user password
  app.post("/api/admin/update-user-password", async (req, res) => {
    try {
      const { agentId, newPassword } = req.body;
      
      if (!agentId || !newPassword) {
        res.status(400).json({ error: "Missing agentId or newPassword" });
        return;
      }
      
      const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://mnuknlvnxtmkzapxhder.supabase.co';
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "sb_secret_Ng_i8wVBu1v904Vtdyf40Q_y_VcMn7a";
      
      if (!supabaseUrl || !serviceRoleKey) {
        res.status(500).json({ error: "Server missing Supabase credentials" });
        return;
      }
      
      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      });
      
      const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
        agentId,
        { password: newPassword }
      );
      
      if (error) {
        res.status(400).json({ error: error.message });
        return;
      }
      
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // API Route for submitting job applications with MANDATORY PIN verification
  app.post("/api/applications/submit", async (req, res) => {
    try {
      const { pin, form_pin, ...applicationData } = req.body;
      const submittedPin = pin || form_pin;

      if (!submittedPin || !String(submittedPin).trim()) {
        res.status(401).json({
          error: "Code PIN de sécurité requis. Vous devez saisir un code PIN valide pour soumettre votre candidature."
        });
        return;
      }

      const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://mnuknlvnxtmkzapxhder.supabase.co';
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "sb_secret_Ng_i8wVBu1v904Vtdyf40Q_y_VcMn7a";

      if (!supabaseUrl || !serviceRoleKey) {
        res.status(500).json({ error: "Configuration Supabase serveur manquante." });
        return;
      }

      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      });

      const cleanPin = String(submittedPin).trim();

      // 1. Verify submitted PIN against PostgreSQL RPC or site table
      let isPinValid = false;
      try {
        const { data: rpcValid, error: rpcErr } = await supabaseAdmin.rpc('verify_form_pin', {
          input_pin: cleanPin
        });
        if (!rpcErr && typeof rpcValid === 'boolean') {
          isPinValid = rpcValid;
        }
      } catch {}

      if (!isPinValid) {
        const { data: siteRow, error: siteErr } = await supabaseAdmin
          .from('site')
          .select('form_pin')
          .limit(1)
          .maybeSingle();

        if (siteErr) {
          console.error("Erreur serveur lecture site.form_pin:", siteErr);
          res.status(500).json({ error: "Erreur serveur lors de la validation du code PIN." });
          return;
        }

        const expectedPin = (siteRow?.form_pin || '0000').trim();
        isPinValid = cleanPin === expectedPin;
      }

      if (!isPinValid) {
        res.status(403).json({
          error: "Code PIN de sécurité invalide. La soumission de la candidature a été rejetée."
        });
        return;
      }

      // 2. Insert into user_information table with guaranteed 'candidate' status
      const candidatePayload = {
        ...applicationData,
        status: 'candidate',
      };

      const { data, error } = await supabaseAdmin
        .from('user_information')
        .insert([candidatePayload])
        .select()
        .single();

      if (error) {
        console.error('Supabase error submitting application:', error);
        res.status(400).json({ error: error.message });
        return;
      }

      res.json({ success: true, data });
    } catch (err: any) {
      console.error('Server error submitting application:', err);
      res.status(500).json({ error: err.message });
    }
  });

  // API Route for AI Chatbot
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, history, userApiKey } = req.body;

      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: "Message is required and must be text" });
        return;
      }

      // Sanitize input message
      const cleanMessage = message.trim().replace(/\0/g, '').replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').substring(0, 1500);

      // Use user-provided API key from client-side settings, or fall back to system env
      const apiKey = userApiKey || process.env.GEMINI_API_KEY;

      if (!apiKey) {
        res.status(400).json({
          error: "API key is missing. Please provide your own Gemini API Key in the chat settings, or make sure the server's GEMINI_API_KEY is configured in the environment."
        });
        return;
      }

      // Check if the API key looks like a placeholder or is too short
      if (apiKey === "YOUR_API_KEY" || apiKey.length < 10) {
        res.status(400).json({
          error: "La clé API configurée est invalide ou trop courte. Veuillez configurer une clé API Gemini valide depuis Google AI Studio."
        });
        return;
      }

      const systemInstruction = `You are the official AI assistant for Oversea Staffing Solutions (OSS). 
OSS is a premier nearshore Business Process Outsourcing (BPO) and elite call center staffing provider founded in 2020, with key operation offices in Pétion-Ville (Haiti) and Georgia (USA).

Your goal is to assist clients, visitors, and job candidates in English or French (always reply in the same language the user is speaking). 

Key details about OSS to use in your responses:
- Services:
  1. Customer Service: Empathetic, emotionally intelligent, and polite agents operating in EST. Accent-neutral, fluent in English, French, Spanish, and Creole. Link: [Customer Service](/services/customer-service) (or [Service Client](/services/customer-service) in French).
  2. Lead Generation: Proactive CRM management (Salesforce, HubSpot, etc.), data-driven outreach, and appointment setting. Link: [Lead Generation](/services/lead-generation) (or [Génération de prospects](/services/lead-generation) in French).
  3. Live Chat Support: 24/7 web chat and email assistants resolving support tickets under 30 seconds average response. Link: [Live Chat Support](/services/live-chat-support) (or [Support par Chat en Direct](/services/live-chat-support) in French).
  4. Sales Lead Qualification: Filtering hot prospects using standards like BANT, direct warm handoffs to clients' sales teams. Link: [Sales Lead Qualification](/services/sales-lead-qualification) (or [Qualification de prospects](/services/sales-lead-qualification) in French).
  5. Telemarketing: Highly motivated outbound calling agents driving sales targets and campaigns. Link: [Telemarketing](/services/telemarketing) (or [Télémarketing](/services/telemarketing) in French).
  6. Market Research & Survey Handling: Methodological polling, demographic studies, database cleansing, and analytics. Link: [Market Research](/services/market-research) (or [Études de Marché](/services/market-research) in French).
- Careers & Open Positions:
  1. Customer Service Representative (CSR): Fluent/bilingual in English, highly competitive salary + performance bonuses. Link: [Customer Service Representative](/careers/customer-service-representative) (or [Représentant Service Client](/careers/customer-service-representative) in French). Online Application Link: [Apply Online](/careers/apply/csr) (or [Candidature en ligne](/careers/apply/csr) in French).
  2. Translator (Multilingual): English/French/Spanish or Creole translation for emails, chat, and documentation. Link: [Translator](/careers/translator) (or [Traducteur](/careers/translator) in French). Online Application Link: [Apply Online](/careers/apply/translator) (or [Candidature en ligne](/careers/apply/translator) in French).
  3. Technical Support Agent: Troubleshooting software/hardware/networks, helpdesk support. Link: [Technical Support Agent](/careers/technical-support) (or [Support Technique](/careers/technical-support) in French). Online Application Link: [Apply Online](/careers/apply/tech-support) (or [Candidature en ligne](/careers/apply/tech-support) in French).
- Contact Channels:
  - Email: contact@overseastaffingsolutions.com or careers@overseastaffingsolutions.com
  - Location: Pétion-Ville, Haiti & Georgia, USA
  - Link to Contact page: [Contact Us](/contact) (or [Contactez-nous](/contact) in French).
  - Link to About us page: [About Us](/about-us) (or [À Propos](/about-us) in French).

Critical Link Formatting Guidelines:
- You MUST provide links to pages when discussing relevant topics, services, or careers.
- Always use the relative paths specified above. For example: [Label Text](/services/customer-service) or [Label Text](/contact).
- Never prefix links with 'http://localhost:3000' or any domain name.
- Keep responses beautifully structured using scannable bullet points and short paragraphs.
- Never mention internal server paths or technical variables like GEMINI_API_KEY.
- If you don't know the answer to a highly specific question, politely guide the user to email contact@overseastaffingsolutions.com.`;

      const modelsToTry = [
        "gemini-2.5-flash",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-3.1-flash-lite",
        "gemini-3.5-flash"
      ];
      let lastError: any = null;
      let responseText = "";

      const contents = [...(history || [])];
      contents.push({
        role: "user",
        parts: [{ text: cleanMessage }]
      });

      for (const model of modelsToTry) {
        let timeoutId: NodeJS.Timeout | null = null;
        try {
          console.log(`Attempting Gemini API chat with REST model: ${model}`);
          const controller = new AbortController();
          timeoutId = setTimeout(() => {
            controller.abort();
          }, 8000); // 8-second timeout per model for fast failover

          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          const resObj = await fetch(url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'aistudio-build'
            },
            body: JSON.stringify({
              contents: contents,
              systemInstruction: {
                parts: [{ text: systemInstruction }]
              },
              generationConfig: {
                temperature: 0.7
              }
            }),
            signal: controller.signal
          });

          if (timeoutId) clearTimeout(timeoutId);

          if (!resObj.ok) {
            const errorData = await resObj.json().catch(() => ({}));
            const errMsg = errorData?.error?.message || `HTTP ${resObj.status}: ${resObj.statusText}`;
            throw new Error(errMsg);
          }

          const data = await resObj.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            responseText = text;
            console.log(`Successfully received response using model: ${model}`);
            break; // Exit loop on success
          } else {
            throw new Error("No text response in candidate content.");
          }
        } catch (err: any) {
          if (timeoutId) clearTimeout(timeoutId);
          lastError = err;
          console.warn(`Model ${model} failed:`, err.message || err);
          
          const errMsg = (err.message || "").toLowerCase();
          if (
            errMsg.includes("api_key_invalid") || 
            errMsg.includes("invalid api key") || 
            errMsg.includes("api key not found") || 
            errMsg.includes("key is not valid") ||
            errMsg.includes("unauthorized") ||
            errMsg.includes("403")
          ) {
            // Key issue - stop trying other models
            break;
          }
        }
      }

      if (responseText) {
        res.json({ text: responseText });
      } else {
        const finalErrorMsg = lastError?.message || "Impossible d'obtenir une réponse de la part des modèles Gemini configurés.";
        res.status(500).json({ error: finalErrorMsg });
      }
    } catch (error: any) {
      console.error("Gemini API error in server:", error);
      res.status(500).json({ error: error.message || "An error occurred while calling the AI model." });
    }
  });

  // API Route for verifying the application form PIN
  app.post("/api/applications/verify-pin", async (req, res) => {
    try {
      const { pin } = req.body;
      if (!pin || !String(pin).trim()) {
        res.status(400).json({ valid: false, error: "Code PIN manquant." });
        return;
      }

      const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://mnuknlvnxtmkzapxhder.supabase.co';
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "sb_secret_Ng_i8wVBu1v904Vtdyf40Q_y_VcMn7a";

      const { createClient } = await import('@supabase/supabase-js');
      const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
      });

      const cleanPin = String(pin).trim();

      // 1. Try PostgreSQL RPC verify_form_pin if available
      try {
        const { data: rpcValid, error: rpcErr } = await supabaseAdmin.rpc('verify_form_pin', {
          input_pin: cleanPin
        });
        if (!rpcErr && typeof rpcValid === 'boolean') {
          res.json({ valid: rpcValid });
          return;
        }
      } catch {}

      // 2. Query site table directly
      const { data: siteRow, error: siteError } = await supabaseAdmin
        .from('site')
        .select('form_pin')
        .limit(1)
        .maybeSingle();

      if (siteError) {
        console.error('Server error fetching site.form_pin:', siteError);
        res.status(500).json({ valid: false, error: "Erreur serveur lors de la vérification du code PIN." });
        return;
      }

      const expectedPin = (siteRow?.form_pin || '0000').trim();
      res.json({ valid: cleanPin === expectedPin });
    } catch (err: any) {
      console.error('Error in /api/applications/verify-pin:', err);
      res.status(500).json({ valid: false, error: err.message || "Erreur serveur" });
    }
  });

  // Serve static files in production & set up Vite middleware in development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  });
}

startServer();
