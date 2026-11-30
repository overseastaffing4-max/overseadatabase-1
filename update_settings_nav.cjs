const fs = require('fs');
const path = 'src/SettingsPage.tsx';
let content = fs.readFileSync(path, 'utf8');

// Add User to icons
content = content.replace(
  /  Users,\n  Crown,/,
  `  Users,\n  Crown,\n  User,`
);

// Add the account component import
content = content.replace(
  /import SettingsHistoryTab from '.\/components\/settings\/SettingsHistoryTab';/,
  `import SettingsHistoryTab from './components/settings/SettingsHistoryTab';\nimport SettingsAccountTab from './components/settings/SettingsAccountTab';`
);

// Update navItems
const navItemsRegex = /  const navItems = \[\s*\{[\s\S]*?\}\n  \];/;
const newNavItems = `  const allNavItems = [
    {
      id: 'history' as SettingsTab,
      label: isFr ? 'Historique' : 'History',
      subtitle: isFr ? 'Audit logs & diffs' : 'Audit logs & diffs',
      icon: History,
      color: 'text-[#FC9905]',
      bgActive: 'bg-amber-500/10 text-amber-900 dark:text-amber-300 border-amber-300 dark:border-amber-700/60'
    },
    {
      id: 'account' as SettingsTab,
      label: isFr ? 'Mon Compte' : 'Account Management',
      subtitle: isFr ? 'Changer votre PIN' : 'Change your PIN',
      icon: User,
      color: 'text-emerald-500',
      bgActive: 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700/60'
    },
    {
      id: 'admins' as SettingsTab,
      label: isFr ? 'Gestion des Admins' : 'Admin Management',
      subtitle: isFr ? 'Ajout, PIN & suppression' : 'Add, PIN & delete',
      icon: Users,
      color: 'text-[#110195] dark:text-blue-400',
      bgActive: 'bg-blue-500/10 text-blue-900 dark:text-blue-300 border-blue-300 dark:border-blue-700/60'
    },
    {
      id: 'superadmin' as SettingsTab,
      label: isFr ? 'Admin Suprême' : 'Supreme Admin',
      subtitle: isFr ? 'Rôles Admin / Super Admin' : 'Admin / Super Admin roles',
      icon: Crown,
      color: 'text-amber-500',
      bgActive: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border-amber-400 dark:border-amber-600/60'
    }
  ];

  const isAdminOnly = session?.role !== 'Super Admin' && session?.role !== 'Supreme Admin';
  const navItems = allNavItems.filter(item => {
    if (isAdminOnly && (item.id === 'admins' || item.id === 'superadmin')) return false;
    return true;
  });`;

content = content.replace(navItemsRegex, newNavItems);

// Update activeTab logic
content = content.replace(
  /tabParam === 'admins' || tabParam === 'superadmin' || tabParam === 'history'/,
  `tabParam === 'admins' || tabParam === 'superadmin' || tabParam === 'history' || tabParam === 'account'`
);

content = content.replace(
  /if \(tabParam && \(tabParam === 'history' || tabParam === 'admins' || tabParam === 'superadmin'\)\) \{/,
  `if (tabParam && (tabParam === 'history' || tabParam === 'admins' || tabParam === 'superadmin' || tabParam === 'account')) {`
);

// Update breadcrumb
content = content.replace(
  /\{activeTab === 'history' && \(isFr \? 'Historique' : 'History'\)\}/,
  `{activeTab === 'history' && (isFr ? 'Historique' : 'History')}
                {activeTab === 'account' && (isFr ? 'Mon Compte' : 'Account')}`
);

// Render new tab
content = content.replace(
  /\{activeTab === 'history' && <SettingsHistoryTab \/>\}/,
  `{activeTab === 'history' && <SettingsHistoryTab />}
              {activeTab === 'account' && <SettingsAccountTab session={session} />}`
);

fs.writeFileSync(path, content);
