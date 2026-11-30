const fs = require('fs');

const path = 'src/ProtectedRoute.tsx';
let content = fs.readFileSync(path, 'utf8');

// Update SuperAdminSession interface to allow more roles
content = content.replace(
  /export interface SuperAdminSession \{[\s\S]*?\}/,
  `export interface SuperAdminSession {\n  nameUser: string;\n  role: string;\n  authenticatedAt: number;\n}`
);

// Update getSuperAdminSession logic
content = content.replace(
  /export function getSuperAdminSession\(\): SuperAdminSession \| null \{[\s\S]*?return null;\n  \}\n\}/,
  `export function getSuperAdminSession(): SuperAdminSession | null {\n  try {\n    const raw = sessionStorage.getItem('super_admin_session');\n    if (!raw) return null;\n    const parsed = JSON.parse(raw);\n    if (parsed && parsed.nameUser) {\n      return parsed;\n    }\n    return null;\n  } catch {\n    return null;\n  }\n}`
);

// Update role checking logic in handlePinSubmit
content = content.replace(
  /      \/\/ 2\. Check Role: MUST BE "Super Admin"[\s\S]*?        return;\n      \}\n\n      \/\/ Success/g,
  `      // 2. Check Role: allow Admin, Super Admin, Supreme Admin\n      const userName = userDoc.nameUser || userDoc.name || 'Utilisateur';\n      let userRole = userDoc.role;\n      if (!userRole) {\n        userRole = userName === 'MIKE THOMPSON' ? 'Super Admin' : 'Admin';\n      }\n      // Normalize 'Super' to 'Admin'\n      if (userRole === 'Super') {\n        userRole = 'Admin';\n      }\n\n      if (userRole !== 'Super Admin' && userRole !== 'Admin' && userRole !== 'Supreme Admin') {\n        // PIN exists but role is not authorized -> Refuse access\n        const newAttempts = attempts + 1;\n        setAttempts(newAttempts);\n        localStorage.setItem('super_admin_failed_attempts', newAttempts.toString());\n\n        setErrorDetails({\n          nameUser: userName,\n          currentRole: userRole\n        });\n\n        if (newAttempts >= MAX_ATTEMPTS) {\n          const lockoutTime = Date.now() + LOCKOUT_DURATION_MS;\n          setLockoutUntil(lockoutTime);\n          localStorage.setItem('super_admin_lockout_until', lockoutTime.toString());\n        }\n\n        setAuthError(\n          isFr\n            ? \`Accès Refusé : Le code PIN est valide pour "\${userName}", mais son rôle est "\${userRole}".\`\n            : \`Access Denied: The PIN code belongs to "\${userName}", but their role is "\${userRole}".\`\n        );\n        setIsSubmitting(false);\n        return;\n      }\n\n      // Log the login to history\n      try {\n        const { addDoc, serverTimestamp } = require('firebase/firestore');\n        await addDoc(collection(db, 'history'), {\n          action: 'Connected to Settings',\n          user: userName,\n          role: userRole,\n          details: 'Logged into settings portal',\n          timestamp: serverTimestamp(),\n        });\n      } catch (err) {\n        console.error('Error logging to history:', err);\n      }\n\n      // Success`
);

// Add serverTimestamp and addDoc to the firestore imports
content = content.replace(
  /import \{ collection, getDocs, query, where \} from 'firebase\/firestore';/,
  `import { collection, getDocs, query, where, addDoc, serverTimestamp } from 'firebase/firestore';`
);

// Also remove `require` in the try block
content = content.replace(
  /        const \{ addDoc, serverTimestamp \} = require\('firebase\/firestore'\);\n/,
  ''
);

fs.writeFileSync(path, content);
