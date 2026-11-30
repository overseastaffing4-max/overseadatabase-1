
import React, { useState, useEffect } from 'react';
import {
  Eye,
  Edit2,
  Trash2,
  ArrowUpDown
} from 'lucide-react';
import { UserInformation } from '../../types/userInformation';
import { getRoleBadge } from '../../utils/roleBadge';

interface RegisterTableProps {
  users: UserInformation[];
  onView: (user: UserInformation) => void;
  onEdit: (user: UserInformation) => void;
  onDelete: (user: UserInformation) => void;
  searchQuery: string;
}

type SortField =
  | 'name'
  | 'role'
  | 'email'
  | 'phone'
  | 'gender'
  | 'status';

type SortOrder = 'asc' | 'desc';

// ============================================================
// TOP-LEVEL SEARCH HIGHLIGHT (Avoids re-mounting on parent state update)
// ============================================================
const HighlightMatch = ({
  text,
  query
}: {
  text: string | null | undefined;
  query: string;
}) => {
  const val = text !== null && text !== undefined ? String(text) : '';
  if (!val) return <>-</>;
  if (!query || !query.trim()) {
    return <>{val}</>;
  }

  const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = val.split(
    new RegExp(`(${escapeRegExp(query.trim())})`, 'gi')
  );

  return (
    <>
      {parts.map((part, i) =>
        (part || '').toLowerCase() === (query || '').trim().toLowerCase() ? (
          <mark
            key={i}
            className="search-highlight-match rounded-sm bg-yellow-300 px-0.5 text-gray-900 dark:bg-yellow-500/80 dark:text-white font-semibold transition-all duration-200 inline-block"
          >
            {part}
          </mark>
        ) : (
          part
        )
      )}
    </>
  );
};

export default function RegisterTable({
  users,
  onView,
  onEdit,
  onDelete,
  searchQuery
}: RegisterTableProps) {
  const [sortField, setSortField] =
    useState<SortField>('name');

  const [sortOrder, setSortOrder] =
    useState<SortOrder>('asc');

  // ============================================================
  // PAGINATION
  // ============================================================

  const [itemsPerPage, setItemsPerPage] =
    useState(25);

  const [currentPage, setCurrentPage] =
    useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // ============================================================
  // SORTING
  // ============================================================

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(
        sortOrder === 'asc' ? 'desc' : 'asc'
      );
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  const getSortValue = (
    user: UserInformation,
    field: SortField
  ) => {
    switch (field) {
      case 'name':
        return `${user.first_name || ''} ${user.last_name || ''}`.trim().toLowerCase();

      case 'role':
        return (user.role || 'staff').toLowerCase();

      case 'email':
        return (user.email || '').toLowerCase();

      case 'phone':
        return user.phone_primary || '';

      case 'gender':
        return user.gender || '';

      case 'status':
        return user.status || '';

      default:
        return '';
    }
  };

  const sortedUsers = [...users].sort(
    (a, b) => {
      const valA = getSortValue(a, sortField);
      const valB = getSortValue(b, sortField);

      if (valA < valB) {
        return sortOrder === 'asc' ? -1 : 1;
      }

      if (valA > valB) {
        return sortOrder === 'asc' ? 1 : -1;
      }

      return 0;
    }
  );

  const getStatusBadge = (status: string) => {
    const config: Record<string, { label: string; className: string }> = {
      active: {
        label: 'Active',
        className: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      },
      inactive: {
        label: 'Inactive',
        className: 'bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400 border-red-200 dark:border-red-900/50'
      },
      candidate: {
        label: 'Candidate',
        className: 'bg-yellow-500/20 text-yellow-800 dark:text-yellow-300 border-yellow-500/40'
      },
      selected: {
        label: 'Selected',
        className: 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30'
      },
      fired: {
        label: 'Fired',
        className: 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30'
      },
      terminated: {
        label: 'Terminated',
        className: 'bg-red-500/20 text-red-700 dark:text-red-300 border-red-500/30'
      },
      not_eligible_to_rehire: {
        label: 'Not Eligible to Rehire',
        className: 'bg-gray-500/20 text-gray-700 dark:text-gray-300 border-gray-500/30'
      },
      demissionne: {
        label: 'Resigned',
        className: 'bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-500/30'
      }
    };

    const c = config[status] || {
      label: status || 'Unknown',
      className: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700'
    };

    return (
      <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${c.className}`}>
        {c.label}
      </span>
    );
  };

  // ============================================================
  // PAGINATION LOGIC
  // ============================================================

  const totalPages = Math.ceil(
    sortedUsers.length / itemsPerPage
  );

  const paginatedUsers = sortedUsers.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // ============================================================
  // SORT HEADER
  // ============================================================

  const SortHeader = ({
    field,
    label
  }: {
    field: SortField;
    label: string;
  }) => (
    <th
      onClick={() => handleSort(field)}
      className="
        sticky top-0 z-20
        cursor-pointer
        border-r border-gray-300
        bg-gray-100
        px-4 py-4
        text-left
        text-xs
        font-bold
        uppercase
        tracking-wider
        text-gray-600
        transition-colors
        hover:bg-gray-200
        dark:border-gray-700
        dark:bg-gray-900
        dark:text-gray-300
        dark:hover:bg-gray-800
      "
    >
      <div className="flex items-center gap-2">
        <span>{label}</span>

        <ArrowUpDown
          className={`h-3.5 w-3.5 shrink-0 ${
            sortField === field
              ? 'text-[#FC9905]'
              : 'text-gray-400'
          }`}
        />
      </div>
    </th>
  );

  // ============================================================
  // RETURN
  // ============================================================

  return (
    <div
      className="
        mt-6
        overflow-hidden
        rounded-2xl
        border
        border-gray-300
        bg-white
        shadow-xl
        dark:border-gray-700
        dark:bg-[#1E293B]
      "
    >

      {/* ========================================================
          TABLE SCROLL CONTAINER
      ========================================================= */}

      <div className="max-h-[calc(100vh-300px)] overflow-auto">

        <table className="min-w-[1200px] w-full border-collapse">

          {/* ======================================================
              TABLE HEADER
          ====================================================== */}

          <thead>
            <tr className="border-b-2 border-gray-300 dark:border-gray-700">

              {/* NUMBER */}
              <th
                className="
                  sticky top-0 z-20
                  w-16
                  border-r border-gray-300
                  bg-gray-100
                  px-4 py-4
                  text-left
                  text-xs
                  font-bold
                  uppercase
                  tracking-wider
                  text-gray-600
                  dark:border-gray-700
                  dark:bg-gray-900
                  dark:text-gray-300
                "
              >
                #
              </th>

              {/* STATUS */}
              <SortHeader
                field="status"
                label="Status"
              />

              {/* PHOTO */}
              <th
                className="
                  sticky top-0 z-20
                  w-20
                  border-r border-gray-300
                  bg-gray-100
                  px-4 py-4
                  text-left
                  text-xs
                  font-bold
                  uppercase
                  tracking-wider
                  text-gray-600
                  dark:border-gray-700
                  dark:bg-gray-900
                  dark:text-gray-300
                "
              >
                Photo
              </th>

              {/* NAME */}
              <SortHeader
                field="name"
                label="Full Name"
              />

              {/* ROLE */}
              <SortHeader
                field="role"
                label="Role"
              />

              {/* EMAIL */}
              <SortHeader
                field="email"
                label="Email"
              />

              {/* PHONE */}
              <SortHeader
                field="phone"
                label="Phone"
              />

              {/* GENDER */}
              <SortHeader
                field="gender"
                label="Gender"
              />

              {/* ADDRESS */}
              <th
                className="
                  sticky top-0 z-20
                  min-w-[220px]
                  border-r border-gray-300
                  bg-gray-100
                  px-4 py-4
                  text-left
                  text-xs
                  font-bold
                  uppercase
                  tracking-wider
                  text-gray-600
                  dark:border-gray-700
                  dark:bg-gray-900
                  dark:text-gray-300
                "
              >
                Address
              </th>

              {/* ACTIONS */}
              <th
                className="
                  sticky right-0 top-0 z-30
                  min-w-[150px]
                  border-l-2 border-gray-300
                  bg-gray-100
                  px-4 py-4
                  text-right
                  text-xs
                  font-bold
                  uppercase
                  tracking-wider
                  text-gray-600
                  shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)]
                  dark:border-gray-700
                  dark:bg-gray-900
                  dark:text-gray-300
                "
              >
                Actions
              </th>

            </tr>
          </thead>

          {/* ======================================================
              TABLE BODY
          ====================================================== */}

          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">

            {paginatedUsers.length === 0 ? (

              <tr>
                <td
                  colSpan={10}
                  className="
                    px-4
                    py-12
                    text-center
                    text-sm
                    text-gray-500
                    dark:text-gray-400
                  "
                >
                  No employees found.
                </td>
              </tr>

            ) : (

              paginatedUsers.map((user, idx) => (

                <tr
                  key={user.id}
                  className={`
                    border-b
                    border-gray-200
                    transition-colors
                    dark:border-gray-700
                    ${
                      user.status === 'fired'
                        ? 'bg-red-500/10 hover:bg-red-500/20 dark:bg-red-900/10 dark:hover:bg-red-900/20'
                        : 'hover:bg-gray-50 dark:hover:bg-slate-800/50'
                    }
                  `}
                >

                  {/* ==================================================
                      NUMBER
                  =================================================== */}

                  <td
                    className="
                      whitespace-nowrap
                      border-r
                      border-gray-200
                      px-4 py-4
                      text-sm
                      text-gray-500
                      dark:border-gray-700
                      dark:text-gray-400
                    "
                  >
                    {(currentPage - 1) *
                      itemsPerPage +
                      idx +
                      1}
                  </td>

                  {/* ==================================================
                      STATUS
                  =================================================== */}

                  <td
                    className="
                      min-w-[120px]
                      whitespace-nowrap
                      border-r
                      border-gray-200
                      px-4 py-4
                      dark:border-gray-700
                    "
                  >
                    {getStatusBadge(user.status)}
                  </td>

                  {/* ==================================================
                      PHOTO
                  =================================================== */}

                  <td
                    className="
                      whitespace-nowrap
                      border-r
                      border-gray-200
                      px-4 py-4
                      dark:border-gray-700
                    "
                  >
                    {user.photo_url ? (

                      <img
                        src={user.photo_url}
                        alt="Profile"
                        className="
                          h-10
                          w-10
                          rounded-full
                          border-2
                          border-gray-200
                          object-cover
                          dark:border-gray-700
                        "
                      />

                    ) : (

                      <div
                        className="
                          flex
                          h-10
                          w-10
                          items-center
                          justify-center
                          rounded-full
                          border-2
                          border-gray-200
                          bg-gray-100
                          font-bold
                          uppercase
                          text-gray-500
                          dark:border-gray-700
                          dark:bg-gray-700
                          dark:text-gray-300
                        "
                      >
                        {user.first_name?.[0] || ''}
                        {user.last_name?.[0] || ''}
                      </div>

                    )}
                  </td>

                  {/* ==================================================
                      FULL NAME
                  =================================================== */}

                  <td
                    className="
                      min-w-[190px]
                      border-r
                      border-gray-200
                      px-4 py-4
                      dark:border-gray-700
                    "
                  >

                    <div className="text-sm font-bold text-gray-900 dark:text-white">

                      <HighlightMatch
                        text={`${user.first_name} ${user.last_name}`}
                        query={searchQuery}
                      />

                    </div>

                    {user.preferred_name && (

                      <div className="mt-1 text-xs text-gray-500 dark:text-gray-400">

                        alias:{' '}

                        <HighlightMatch
                          text={user.preferred_name}
                          query={searchQuery}
                        />

                      </div>

                    )}

                  </td>

                  {/* ==================================================
                      ROLE
                  =================================================== */}

                  <td
                    className="
                      whitespace-nowrap
                      border-r
                      border-gray-200
                      px-4 py-4
                      dark:border-gray-700
                    "
                  >
                    {getRoleBadge(user.role)}
                  </td>

                  {/* ==================================================
                      EMAIL
                  =================================================== */}

                  <td
                    className="
                      min-w-[240px]
                      border-r
                      border-gray-200
                      px-4 py-4
                      text-sm
                      text-gray-600
                      dark:border-gray-700
                      dark:text-gray-300
                    "
                  >

                    <span className="block truncate">
                      <HighlightMatch
                        text={user.email || '-'}
                        query={searchQuery}
                      />
                    </span>

                  </td>

                  {/* ==================================================
                      PHONE
                  =================================================== */}

                  <td
                    className="
                      min-w-[150px]
                      whitespace-nowrap
                      border-r
                      border-gray-200
                      px-4 py-4
                      text-sm
                      text-gray-600
                      dark:border-gray-700
                      dark:text-gray-300
                    "
                  >

                    <HighlightMatch
                      text={user.phone_primary || '-'}
                      query={searchQuery}
                    />

                  </td>

                  {/* ==================================================
                      GENDER
                  =================================================== */}

                  <td
                    className="
                      min-w-[110px]
                      whitespace-nowrap
                      border-r
                      border-gray-200
                      px-4 py-4
                      text-sm
                      text-gray-600
                      dark:border-gray-700
                      dark:text-gray-300
                    "
                  >
                    <HighlightMatch text={user.gender} query={searchQuery} />
                  </td>

                  {/* ==================================================
                      ADDRESS
                  =================================================== */}

                  <td
                    className="
                      min-w-[220px]
                      max-w-[280px]
                      border-r
                      border-gray-200
                      px-4 py-4
                      text-sm
                      text-gray-600
                      dark:border-gray-700
                      dark:text-gray-300
                    "
                  >

                    <span
                      className="block truncate"
                      title={`${user.address_1 || ''} ${
                        user.city || ''
                      } ${user.country || ''}`}
                    >
                      <HighlightMatch
                        text={`${user.address_1 || ''} ${user.city || ''} ${user.country || ''}`}
                        query={searchQuery}
                      />
                    </span>

                  </td>

                  {/* ==================================================
                      ACTIONS
                  =================================================== */}

                  <td
                    className={`
                      sticky
                      right-0
                      z-10
                      whitespace-nowrap
                      border-l-2
                      border-gray-300
                      px-4 py-4
                      text-right
                      shadow-[-8px_0_12px_-8px_rgba(0,0,0,0.25)]
                      dark:border-gray-700
                      ${
                        user.status === 'fired'
                          ? 'bg-[#FEF2F2] dark:bg-[#251417]'
                          : 'bg-white dark:bg-[#1E293B]'
                      }
                    `}
                  >

                    <div className="flex items-center justify-end gap-2">

                      {/* VIEW */}
                      <button
                        type="button"
                        onClick={() => onView(user)}
                        className="
                          inline-flex
                          h-9
                          w-9
                          items-center
                          justify-center
                          rounded-lg
                          border
                          border-blue-200
                          bg-blue-50
                          text-blue-600
                          transition-all
                          hover:border-blue-300
                          hover:bg-blue-100
                          hover:text-blue-700
                          dark:border-blue-800
                          dark:bg-blue-950/50
                          dark:text-blue-400
                          dark:hover:bg-blue-900/50
                        "
                        title="View Details"
                        aria-label="View Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>

                    </div>

                  </td>

                </tr>

              ))

            )}

          </tbody>

        </table>

      </div>

      {/* ============================================================
          PAGINATION FOOTER
      ============================================================ */}

      <div
        className="
          flex
          flex-col
          gap-4
          border-t
          border-gray-300
          bg-gray-50
          px-6
          py-4
          dark:border-gray-700
          dark:bg-gray-900/30
          lg:flex-row
          lg:items-center
          lg:justify-between
        "
      >

        {/* ==========================================================
            PAGINATION INFO
        =========================================================== */}

        <div className="flex flex-wrap items-center gap-4">

          <span className="text-sm text-gray-500 dark:text-gray-400">

            {sortedUsers.length === 0
              ? 'Showing 0 to 0 of 0 entries'
              : `Showing ${
                  (currentPage - 1) *
                    itemsPerPage +
                  1
                } to ${
                  Math.min(
                    currentPage * itemsPerPage,
                    sortedUsers.length
                  )
                } of ${
                  sortedUsers.length
                } entries`}

          </span>

          <select
            value={itemsPerPage}
            onChange={(e) => {
              setItemsPerPage(
                Number(e.target.value)
              );
              setCurrentPage(1);
            }}
            className="
              rounded-lg
              border
              border-gray-300
              bg-white
              px-2
              py-1.5
              text-sm
              text-gray-700
              outline-none
              focus:ring-2
              focus:ring-[#FC9905]
              dark:border-gray-700
              dark:bg-gray-800
              dark:text-gray-300
            "
          >

            <option value={10}>
              10 per page
            </option>

            <option value={25}>
              25 per page
            </option>

            <option value={50}>
              50 per page
            </option>

            <option value={100}>
              100 per page
            </option>

          </select>

        </div>

        {/* ==========================================================
            PAGE CONTROLS
        =========================================================== */}

        <div className="flex items-center gap-2">

          <button
            type="button"
            onClick={() =>
              setCurrentPage((prev) =>
                Math.max(prev - 1, 1)
              )
            }
            disabled={currentPage === 1}
            className="
              rounded-lg
              border
              border-gray-300
              px-3
              py-1.5
              text-sm
              font-medium
              text-gray-700
              transition-colors
              hover:bg-gray-100
              disabled:cursor-not-allowed
              disabled:opacity-50
              dark:border-gray-700
              dark:text-gray-300
              dark:hover:bg-gray-800
            "
          >
            Previous
          </button>

          <div className="flex gap-1">

            {Array.from(
              { length: totalPages },
              (_, i) => i + 1
            ).map((page) => (

              <button
                key={page}
                type="button"
                onClick={() =>
                  setCurrentPage(page)
                }
                className={`
                  flex
                  h-8
                  w-8
                  items-center
                  justify-center
                  rounded-lg
                  text-sm
                  font-medium
                  transition-colors

                  ${
                    currentPage === page
                      ? 'bg-[#FC9905] text-white'
                      : `
                        text-gray-600
                        hover:bg-gray-200
                        dark:text-gray-400
                        dark:hover:bg-gray-800
                      `
                  }
                `}
              >
                {page}
              </button>

            ))}

          </div>

          <button
            type="button"
            onClick={() =>
              setCurrentPage((prev) =>
                Math.min(
                  prev + 1,
                  totalPages
                )
              )
            }
            disabled={
              currentPage === totalPages ||
              totalPages === 0
            }
            className="
              rounded-lg
              border
              border-gray-300
              px-3
              py-1.5
              text-sm
              font-medium
              text-gray-700
              transition-colors
              hover:bg-gray-100
              disabled:cursor-not-allowed
              disabled:opacity-50
              dark:border-gray-700
              dark:text-gray-300
              dark:hover:bg-gray-800
            "
          >
            Next
          </button>

        </div>

      </div>

    </div>
  );
}