import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Briefcase, Lock, Loader2, ShieldCheck, ArrowLeft } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { userInformationService } from '../../services/userInformationService';
import { UserInformation } from '../../types/userInformation';
import { getUserFriendlyErrorMessage } from '../../utils/errorHandler';
import { MESSAGES } from '../../utils/messages';
import AdminLogin from '../../components/admin/AdminLogin';
import AdminDrawer from '../../components/admin/AdminDrawer';

// Helper to convert remote image URL to Base64 data string for jsPDF
const loadImageBase64 = (url: string): Promise<string | null> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } else {
          resolve(null);
        }
      } catch (err) {
        console.error('Error drawing image to canvas:', err);
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
};

// Components
import RegisterStats from '../../components/admin/RegisterStats';
import RegisterSearchBar from '../../components/admin/RegisterSearchBar';
import RegisterTable from '../../components/admin/RegisterTable';
import EmployeeDetailsModal from '../../components/admin/EmployeeDetailsModal';
import EmployeeFormModal from '../../components/admin/EmployeeFormModal';
import RegisterDeleteConfirmModal from '../../components/admin/RegisterDeleteConfirmModal';

export default function Register() {
  const [users, setUsers] = useState<UserInformation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    candidate: 0,
    selected: 0,
    fired: 0,
    notEligibleCount: 0,
    demissionneCount: 0,
  });

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [birthMonthFilter, setBirthMonthFilter] = useState('All');

  // Search Match Tracking
  const currentMatchIndexRef = useRef(-1);
  const [matchStats, setMatchStats] = useState({ current: 0, total: 0 });

  // Modals
  const [viewingUser, setViewingUser] = useState<UserInformation | null>(null);
  const [editingUser, setEditingUser] = useState<UserInformation | null>(null);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserInformation | null>(null);

  // Admin Auth & Drawer
  const { admin, isAuthenticated, loading: authLoading, error: authError, login, logout, setError: setAuthError } = useAdminAuth();
  const [isAdminLoginOpen, setIsAdminLoginOpen] = useState(false);
  const [isAdminDrawerOpen, setIsAdminDrawerOpen] = useState(false);

  const handleOpenAdmin = () => {
    if (isAuthenticated && admin) {
      setIsAdminDrawerOpen(true);
    } else {
      setIsAdminLoginOpen(true);
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchedUsers = await userInformationService.getAllUsers();
      setUsers(fetchedUsers);
      
      const newStats = {
        total: fetchedUsers.length,
        active: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'active').length,
        inactive: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'inactive' || (u.status || '').toLowerCase() === 'terminated').length,
        candidate: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'candidate').length,
        selected: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'selected').length,
        fired: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'fired').length,
        notEligibleCount: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'not_eligible_to_rehire').length,
        demissionneCount: fetchedUsers.filter(u => (u.status || '').toLowerCase() === 'demissionne').length,
      };
      setStats(newStats);
    } catch (err: any) {
      setError(getUserFriendlyErrorMessage(err, MESSAGES.ERROR.FETCH));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Helper to extract birth month (1-12)
  const getBirthMonth = (dob?: string | null): number | null => {
    if (!dob) return null;
    const clean = typeof dob === 'string' ? dob.trim() : '';
    if (!clean) return null;
    const datePart = clean.includes('T') ? clean.split('T')[0] : clean.split(' ')[0];
    
    // Format YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = datePart.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymdMatch) {
      const month = parseInt(ymdMatch[2], 10);
      if (month >= 1 && month <= 12) return month;
    }

    // Format DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = datePart.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (dmyMatch) {
      const m = parseInt(dmyMatch[2], 10);
      if (m >= 1 && m <= 12) return m;
    }

    const parsed = new Date(clean);
    if (!isNaN(parsed.getTime())) {
      return parsed.getMonth() + 1;
    }

    return null;
  };

  // Derived Data
  const filteredUsers = useMemo(() => {
    return users.filter(user => {
      const q = (searchQuery || '').toLowerCase().trim();
      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase();
      const address = `${user.address_1 || ''} ${user.city || ''} ${user.country || ''}`.toLowerCase();
      const matchesSearch = !q ||
        fullName.includes(q) ||
        (user.first_name || '').toLowerCase().includes(q) ||
        (user.last_name || '').toLowerCase().includes(q) ||
        (user.preferred_name || '').toLowerCase().includes(q) ||
        (user.email || '').toLowerCase().includes(q) ||
        (user.phone_primary || '').toLowerCase().includes(q) ||
        (user.gender || '').toLowerCase().includes(q) ||
        address.includes(q);

      const statusLower = (user.status || '').toLowerCase();
      const matchesStatus = 
        statusFilter === 'All' ||
        (statusFilter === 'Active' && statusLower === 'active') ||
        (statusFilter === 'Inactive' && (statusLower === 'inactive' || statusLower === 'terminated')) ||
        (statusFilter === 'Candidate' && statusLower === 'candidate') ||
        (statusFilter === 'Selected' && statusLower === 'selected') ||
        (statusFilter === 'Fired' && statusLower === 'fired') ||
        (statusFilter === 'not_eligible_to_rehire' && statusLower === 'not_eligible_to_rehire') ||
        (statusFilter === 'demissionne' && statusLower === 'demissionne');

      const userBirthMonth = getBirthMonth(user.date_of_birth);
      const matchesBirthMonth = 
        birthMonthFilter === 'All' || 
        (userBirthMonth !== null && String(userBirthMonth) === String(birthMonthFilter));

      return matchesSearch && matchesStatus && matchesBirthMonth;
    });
  }, [users, searchQuery, statusFilter, birthMonthFilter]);

  const applyActiveHighlight = (currentIndex: number, matches: NodeListOf<Element>) => {
    matches.forEach((el, idx) => {
      if (idx === currentIndex) {
        el.classList.remove('bg-yellow-300', 'dark:bg-yellow-500/80', 'text-gray-900', 'dark:text-white');
        el.classList.add(
          'bg-[#110195]', 'text-white', 'dark:bg-[#FC9905]', 'dark:text-gray-900',
          'ring-4', 'ring-[#FC9905]', 'dark:ring-blue-400',
          'scale-110', 'z-30', 'relative', 'shadow-lg', 'active-highlight', 'font-black'
        );
      } else {
        el.classList.add('bg-yellow-300', 'dark:bg-yellow-500/80', 'text-gray-900', 'dark:text-white');
        el.classList.remove(
          'bg-[#110195]', 'text-white', 'dark:bg-[#FC9905]', 'dark:text-gray-900',
          'ring-4', 'ring-[#FC9905]', 'dark:ring-blue-400',
          'scale-110', 'z-30', 'relative', 'shadow-lg', 'active-highlight', 'font-black'
        );
      }
    });
  };

  useEffect(() => {
    currentMatchIndexRef.current = -1;
    const updateStats = () => {
      if (!searchQuery || !searchQuery.trim()) {
        setMatchStats({ current: 0, total: 0 });
        return;
      }
      const matches = document.querySelectorAll('.search-highlight-match');
      if (matches.length > 0) {
        currentMatchIndexRef.current = 0;
        applyActiveHighlight(0, matches);
        setMatchStats({ current: 1, total: matches.length });
        const firstMatch = matches[0] as HTMLElement;
        if (firstMatch) {
          firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      } else {
        setMatchStats({ current: 0, total: 0 });
      }
    };
    const t = setTimeout(updateStats, 80);
    return () => clearTimeout(t);
  }, [searchQuery, statusFilter, birthMonthFilter, users.length]);

  const navigateMatch = (direction: 'next' | 'prev') => {
    if (!searchQuery || !searchQuery.trim()) return;
    const matches = document.querySelectorAll('.search-highlight-match');
    if (matches.length === 0) return;
    
    let currentIndex = currentMatchIndexRef.current;
    if (direction === 'next') {
      currentIndex = currentIndex + 1;
      if (currentIndex >= matches.length || currentIndex < 0) currentIndex = 0;
    } else {
      currentIndex = currentIndex - 1;
      if (currentIndex < 0) currentIndex = matches.length - 1;
    }
    currentMatchIndexRef.current = currentIndex;
    
    applyActiveHighlight(currentIndex, matches);
    
    const activeMatch = matches[currentIndex] as HTMLElement;
    if (activeMatch) {
      activeMatch.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }
    setMatchStats({ current: currentIndex + 1, total: matches.length });
  };

  const handleSaveUser = async (
    data: Partial<UserInformation>,
    photoFile?: File,
    photo2File?: File,
    photo2Url?: string
  ) => {
    let photoUrl = data.photo_url;
    const tempId = data.id || 'new-' + Date.now();
    const empName = `${data.last_name || ''}_${data.first_name || ''}`.trim() || 'EMPLOYEE';
    
    if (photoFile) {
      photoUrl = await userInformationService.uploadPhoto(tempId, photoFile, empName);
      data.photo_url = photoUrl;
    }

    if (photo2File) {
      const uploadedPhoto2Url = await userInformationService.uploadSecondaryPhoto(tempId, photo2File, empName);
      data.photo_2_url = uploadedPhoto2Url;
    } else if (photo2Url !== undefined) {
      data.photo_2_url = photo2Url || null;
    }

    if (data.id) {
      await userInformationService.updateUser(data.id, data);
    } else {
      await userInformationService.createUser(data);
    }
    
    await fetchData(); // refresh data
  };

  const handleDeleteUser = async () => {
    if (deletingUser) {
      try {
        await userInformationService.deleteUser(deletingUser.id);
        setDeletingUser(null);
        await fetchData();
      } catch (e) {
        alert("Error deleting user");
      }
    }
  };

  const handleDownloadPDF = async () => {
    if (!filteredUsers || filteredUsers.length === 0) {
      alert("No employee data to export.");
      return;
    }

    try {
      const doc = new jsPDF('landscape', 'mm', 'a4');
      const pdfWidth = doc.internal.pageSize.getWidth(); // 297mm

      let startY = 18;

      // Try loading header image
      const headerUrl = '/header.png';
      const imgData = await loadImageBase64(headerUrl);

      let headerRatio = 109 / 806;
      if (imgData) {
        try {
          const props = doc.getImageProperties(imgData);
          if (props && props.width > 0 && props.height > 0) {
            headerRatio = props.height / props.width;
          }
        } catch {
          // keep default ratio 109 / 806
        }
      }

      // Calculate non-deformed dimensions for landscape page (max height 26mm, proportional width, centered or aligned)
      const maxBannerWidth = pdfWidth - 20;
      const maxBannerHeight = 26;
      let bannerWidth = maxBannerWidth;
      let bannerHeight = bannerWidth * headerRatio;
      if (bannerHeight > maxBannerHeight) {
        bannerHeight = maxBannerHeight;
        bannerWidth = bannerHeight / headerRatio;
      }
      const bannerX = (pdfWidth - bannerWidth) / 2;
      const bannerY = 6;

      const drawRegisterPageHeader = () => {
        if (!imgData) return;
        doc.addImage(imgData, 'PNG', bannerX, bannerY, bannerWidth, bannerHeight);
        const barY = bannerY + bannerHeight + 1.2;
        const fullBarW = pdfWidth - 20;
        const blueW = fullBarW * 0.65;
        doc.setFillColor(17, 1, 149);
        doc.rect(10, barY, blueW, 1.2, 'F');
        doc.setFillColor(252, 153, 5);
        doc.rect(10 + blueW, barY, fullBarW - blueW, 1.2, 'F');
      };

      if (imgData) {
        drawRegisterPageHeader();
        startY = bannerY + bannerHeight + 8;
      } else {
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(17, 1, 149);
        doc.text("Oversea Staffing Solutions", 14, 16);
        startY = 24;
      }

      // Title & Summary
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];
      const selectedMonthName = birthMonthFilter !== 'All' 
        ? monthNames[parseInt(birthMonthFilter, 10) - 1] 
        : null;

      const filterTitleParts = [
        statusFilter !== 'All' ? `${statusFilter} Status` : 'All Statuses',
        selectedMonthName ? `Born in ${selectedMonthName}` : null
      ].filter(Boolean);

      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 1, 149);
      doc.text(`Employee Register (${filterTitleParts.join(' | ')})`, 14, startY);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text(`Exported on ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} | Total: ${filteredUsers.length} employees`, 14, startY + 5);

      const head = [[
        'Status',
        'Full Name',
        'Preferred',
        'Email',
        'Primary Phone',
        'Gender',
        'Address',
        'Joined Date'
      ]];

      const body = filteredUsers.map(u => [
        (u.status || 'Active').toUpperCase(),
        `${u.first_name || ''} ${u.last_name || ''}`.trim(),
        u.preferred_name || '-',
        u.email || '-',
        u.phone_primary || '-',
        u.gender || '-',
        [u.address_1, u.city, u.country].filter(Boolean).join(', ') || '-',
        u.joined_company_date || u.date_joined_company || '-'
      ]);

      autoTable(doc, {
        startY: startY + 10,
        head: head,
        body: body,
        theme: 'grid',
        headStyles: {
          fillColor: [17, 1, 149],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8,
          halign: 'left'
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [40, 40, 40]
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        margin: { top: imgData ? Math.ceil(bannerY + bannerHeight + 6) : 15, left: 10, right: 10, bottom: 10 },
        didDrawPage: (data) => {
          if (data.pageNumber > 1 && imgData) {
            drawRegisterPageHeader();
          }
        }
      });

      const dateStr = new Date().toISOString().slice(0, 10);
      const monthSlug = birthMonthFilter !== 'All' ? `_month_${birthMonthFilter}` : '';
      doc.save(`oversea_employee_register_${statusFilter.toLowerCase()}${monthSlug}_${dateStr}.pdf`);
    } catch (err) {
      console.error('Error generating PDF:', err);
      alert('Failed to generate PDF export.');
    }
  };

  const handleLockPage = () => {
    try {
      sessionStorage.removeItem('admin_register_pin_verified');
    } catch (e) {
      console.warn('Error clearing register session:', e);
    }
    window.dispatchEvent(new CustomEvent('admin_register_lock'));
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B0F19] transition-colors duration-200 flex flex-col">
      {/* HERO SECTION */}
      <section className="bg-gradient-to-r from-[#110195] via-[#110195] to-[#FC9905] pt-12 md:pt-16 pb-14 relative overflow-hidden shrink-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(252,153,5,0.1),transparent)] pointer-events-none" />
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full"
          >
            {/* Back to Dashboard Button */}
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition-colors backdrop-blur-sm mb-6"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Dashboard
            </Link>

            <div className="max-w-4xl mb-10">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                <div className="inline-flex items-center bg-white/80 dark:bg-white/90 backdrop-blur-md px-2.5 py-1 rounded-xl shadow-sm border border-white/60 dark:border-white/40">
                  <img
                    src="https://i.postimg.cc/xjL3Jnyp/profl-simple.png"
                    alt="Oversea Staffing Solutions"
                    className="h-14 md:h-18 w-auto object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FC9905]/20 text-[#FC9905] uppercase tracking-wider backdrop-blur-sm border border-[#FC9905]/30">
                  <Briefcase className="w-3.5 h-3.5" /> Employee Register
                </span>
                <button
                  type="button"
                  onClick={handleLockPage}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/20 hover:bg-red-500/30 text-red-300 transition-colors border border-red-500/20 uppercase tracking-wider backdrop-blur-sm cursor-pointer shadow-xs"
                  title="Verrouiller la page"
                >
                  <Lock className="w-3.5 h-3.5" /> Verrouiller
                </button>
              </div>

              <h1 className="text-4xl md:text-5xl font-display font-bold text-white leading-tight mb-6">
                Employee Register
              </h1>
              <p className="text-lg md:text-xl text-white/90 font-light leading-relaxed">
                Complete directory of Oversea Staffing Solution's employees.
              </p>
            </div>

            <div className="w-full">
              <RegisterStats 
                total={stats.total} 
                active={stats.active} 
                inactive={stats.inactive} 
                candidate={stats.candidate}
                selected={stats.selected}
                fired={stats.fired}
                notEligibleCount={stats.notEligibleCount}
                demissionneCount={stats.demissionneCount}
                onFilter={setStatusFilter} 
              />
            </div>
          </motion.div>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="flex-1 max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <RegisterSearchBar 
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          birthMonthFilter={birthMonthFilter}
          setBirthMonthFilter={setBirthMonthFilter}
          onAdd={() => setIsAddingUser(true)}
          onDownload={handleDownloadPDF}
          matchStats={matchStats}
          navigateMatch={navigateMatch}
        />

        {error && (
          <div className="mt-6 p-4 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-xl border border-red-100 dark:border-red-900/50">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-24">
            <Loader2 className="w-12 h-12 animate-spin text-[#FC9905] mb-4" />
            <p className="text-gray-500 dark:text-gray-400">Loading employees...</p>
          </div>
        ) : (
          <RegisterTable 
            users={filteredUsers}
            searchQuery={searchQuery}
            onView={setViewingUser}
            onEdit={setEditingUser}
            onDelete={setDeletingUser}
          />
        )}
      </main>

      {/* Modals */}
      {viewingUser && (
        <EmployeeDetailsModal user={viewingUser} onClose={() => setViewingUser(null)} />
      )}

      <EmployeeFormModal 
        isOpen={isAddingUser} 
        onClose={() => setIsAddingUser(false)} 
        onSave={handleSaveUser} 
        title="Add Employee"
      />

      <EmployeeFormModal 
        isOpen={!!editingUser} 
        onClose={() => setEditingUser(null)} 
        onSave={handleSaveUser}
        initialData={editingUser}
        title="Edit Employee"
      />

      <RegisterDeleteConfirmModal
        isOpen={!!deletingUser}
        user={deletingUser}
        onConfirm={handleDeleteUser}
        onClose={() => setDeletingUser(null)}
      />

      {/* Admin Login Modal */}
      <AdminLogin
        isOpen={isAdminLoginOpen}
        onClose={() => {
          setIsAdminLoginOpen(false);
          setAuthError(null);
        }}
        onLoginSuccess={() => {
          setIsAdminLoginOpen(false);
          setIsAdminDrawerOpen(true);
        }}
        loginFn={login}
        error={authError}
        loading={authLoading}
      />

      {/* Admin Drawer Shell */}
      <AdminDrawer
        isOpen={isAdminDrawerOpen}
        onClose={() => setIsAdminDrawerOpen(false)}
        admin={admin}
        onLogout={() => {
          logout();
          setIsAdminDrawerOpen(false);
        }}
      />
    </div>
  );
}
