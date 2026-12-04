import { useEffect } from 'react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAssociation } from '../../../contexts/AssociationContext'
import { useAuth } from '../../../contexts/AuthContext'
import { useInventoryInstruments } from '../../../hooks/useInventoryInstruments'
import { useInventoryCategories } from '../../../hooks/useInventoryCategories'
import { fetchInstruments } from '../../../services/instruments/instrumentService'
import { fetchMembers } from '../../../services/associations/associationService'
import {
  fetchInventoryInstruments,
  fetchInventoryCategories,
  fetchInventoryItems,
} from '../../../services/inventory/inventoryService'
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronRight as IconChevronRightSmall,
  IconDownload,
  IconEdit,
  IconGrid,
  IconList,
  IconNote,
  IconPaperclip,
  IconPhoto,
  IconPlus,
  IconSearch,
  IconTag,
  IconTrash,
  IconUser,
} from '../../../components/icons'
import InventoryInstrumentModal from '../../../components/InventoryInstrumentModal/InventoryInstrumentModal'
import InventoryCategoryModal from '../../../components/InventoryCategoryModal/InventoryCategoryModal'
import InventoryItemModal from '../../../components/InventoryItemModal/InventoryItemModal'
import { getStorageUrl } from '../../../utils/storageUrl'
import { useScrollRestoration } from '../../../hooks/useScrollRestoration'
import './InventarioPage.scss'

// ─── CSV Export helpers ─────────────────────────────────────────────────────

function escapeCsvCell(value) {
  if (value == null || value === '') return ''
  const str = String(value)
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`
  return str
}

function downloadCsv(headers, rows, filename) {
  const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
  const bom = '\uFEFF'
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function exportInstrumentsToCsv(instruments, t) {
  const headers = [
    t('inventoryPage.csvNum'),
    t('inventoryPage.colName'),
    t('inventoryPage.csvType'),
    t('inventoryPage.colBrand'),
    t('inventoryPage.colSerial'),
    t('inventoryPage.colYear'),
    t('inventoryPage.colMember'),
    t('inventoryPage.fieldDescription'),
  ]
  const rows = instruments.map((i) => [
    escapeCsvCell(i.number),
    escapeCsvCell(i.name),
    escapeCsvCell(i.instrument_type?.name),
    escapeCsvCell(i.brand),
    escapeCsvCell(i.serial_number),
    escapeCsvCell(i.purchase_year),
    escapeCsvCell(i.assigned_member?.name || i.assigned_custom_name),
    escapeCsvCell(i.description),
  ])
  downloadCsv(headers, rows, `instrumentos-${new Date().toISOString().slice(0, 10)}.csv`)
}

function exportItemsToCsv(items, t) {
  const headers = [
    t('inventoryPage.csvCategory'),
    t('inventoryPage.colName'),
    t('inventoryPage.colBrand'),
    t('inventoryPage.fieldQuantity'),
    t('inventoryPage.colSerial'),
    t('inventoryPage.colYear'),
    t('inventoryPage.fieldDescription'),
  ]
  const rows = items.map((i) => [
    escapeCsvCell(i._category_name),
    escapeCsvCell(i.name),
    escapeCsvCell(i.brand),
    escapeCsvCell(i.quantity),
    escapeCsvCell(i.serial_number),
    escapeCsvCell(i.purchase_year),
    escapeCsvCell(i.description),
  ])
  downloadCsv(headers, rows, `items-inventario-${new Date().toISOString().slice(0, 10)}.csv`)
}

export default function InventarioPage({ activeTab: activeTabProp = 'instruments' }) {
  const { t } = useTranslation()
  const { currentAssociation } = useAssociation()
  const { token } = useAuth()
  const activeTab = activeTabProp
  const [instrumentTypes, setInstrumentTypes] = useState([])
  const [members, setMembers] = useState([])

  const isAdmin = ['admin', 'owner'].includes(currentAssociation?.role)

  const instrHook = useInventoryInstruments(currentAssociation, token, t)
  const catHook = useInventoryCategories(currentAssociation, token, t)

  useEffect(() => {
    if (token) {
      fetchInstruments(token).then(setInstrumentTypes).catch(() => setInstrumentTypes([]))
    }
  }, [token])

  useEffect(() => {
    if (token && currentAssociation?.slug) {
      fetchMembers(token, currentAssociation.slug, { per_page: 'all' })
        .then(({ members: list }) => setMembers(list || []))
        .catch(() => setMembers([]))
    }
  }, [token, currentAssociation?.slug])

  const globalError = instrHook.error || catHook.error
  const globalSuccess = instrHook.successMsg || catHook.successMsg

  return (
    <div className="inventario-page">
      {globalError && <div className="inv-message inv-message--error">{globalError}</div>}
      {globalSuccess && <div className="inv-message inv-message--success">{globalSuccess}</div>}

      {activeTab === 'instruments' && (
        <InstrumentsSection
          hook={instrHook}
          instrumentTypes={instrumentTypes}
          members={members}
          isAdmin={isAdmin}
          t={t}
          association={currentAssociation}
          token={token}
          onExportInstruments={exportInstrumentsToCsv}
        />
      )}

      {activeTab === 'categories' && (
        <CategoriesSection
          hook={catHook}
          isAdmin={isAdmin}
          t={t}
          association={currentAssociation}
          token={token}
          onExportItems={exportItemsToCsv}
        />
      )}
    </div>
  )
}

// ─── Lightbox ─────────────────────────────────────────────────────────────────

function ImageLightbox({ photos, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex)

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') setIdx((i) => Math.min(photos.length - 1, i + 1))
      if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [photos.length, onClose])

  const photo = photos[idx]
  if (!photo) return null

  return (
    <div className="inv-lightbox" onClick={onClose} role="dialog" aria-modal="true">
      <div className="inv-lightbox-inner" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="inv-lightbox-close" onClick={onClose} aria-label="Cerrar">
          <IconChevronDown style={{ transform: 'rotate(45deg)' }} />
        </button>
        {photos.length > 1 && (
          <button type="button" className="inv-lightbox-nav inv-lightbox-nav--prev" onClick={() => setIdx((i) => Math.max(0, i - 1))} disabled={idx === 0} aria-label="Anterior">
            <IconChevronLeft />
          </button>
        )}
        <img src={getStorageUrl(photo.url)} alt={photo.original_name} className="inv-lightbox-img" />
        {photos.length > 1 && (
          <button type="button" className="inv-lightbox-nav inv-lightbox-nav--next" onClick={() => setIdx((i) => Math.min(photos.length - 1, i + 1))} disabled={idx === photos.length - 1} aria-label="Siguiente">
            <IconChevronRightSmall />
          </button>
        )}
        {photos.length > 1 && (
          <div className="inv-lightbox-dots">
            {photos.map((_, i) => (
              <button key={i} type="button" className={`inv-lightbox-dot ${i === idx ? 'is-active' : ''}`} onClick={() => setIdx(i)} aria-label={`Foto ${i + 1}`} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Instruments Section ──────────────────────────────────────────────────────

function InstrumentsSection({ hook, instrumentTypes, members, isAdmin, t, association, token, onExportInstruments }) {
  const {
    instruments, pagination, typeCounts, loading,
    searchInput, setSearchInput, filterTypeId, setFilterTypeId,
    setPage, perPage, setPerPage, viewMode, setViewMode,
    editingInstrument, showModal, modalLoading, modalError,
    handleAdd, handleEdit, handleCloseModal, handleSave, handleDelete,
    handleUploadFile, handleDeleteFile,
  } = hook

  useScrollRestoration(!loading)

  const totalCount = Object.values(typeCounts).reduce((s, n) => s + n, 0)

  const activeTypes = instrumentTypes
    .filter((it) => (typeCounts[it.id] || 0) > 0)
    .sort((a, b) => (typeCounts[b.id] || 0) - (typeCounts[a.id] || 0))

  const handleModalDeleteFile = editingInstrument
    ? (fileId) => handleDeleteFile(editingInstrument, fileId)
    : null

  return (
    <div className="inv-section">
      <div className="inv-instr-layout">

        {/* ── Left: type sidebar ── */}
        <div className="inv-instr-sidebar">
          {isAdmin && (
            <button type="button" className="inv-add-btn inv-cat-add-btn" onClick={handleAdd}>
              <IconPlus aria-hidden />
              <span>{t('inventoryPage.addInstrument')}</span>
            </button>
          )}

          <div className="inv-instr-search-wrap">
            <IconSearch className="inv-search-icon" aria-hidden />
            <input
              type="text"
              className="inv-search"
              placeholder={t('inventoryPage.searchInstruments')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          {(totalCount > 0 || activeTypes.length > 0) && (
            <div className="inv-instr-type-list">
              <button
                type="button"
                className={`inv-instr-type-row ${filterTypeId === '' ? 'is-selected' : ''}`}
                onClick={() => setFilterTypeId('')}
              >
                <IconNote className="inv-instr-type-icon" aria-hidden />
                <span className="inv-instr-type-name">{t('inventoryPage.filterTypeAll')}</span>
                <span className="inv-tree-count">{totalCount}</span>
              </button>
              {activeTypes.map((it) => (
                <button
                  key={it.id}
                  type="button"
                  className={`inv-instr-type-row ${String(filterTypeId) === String(it.id) ? 'is-selected' : ''}`}
                  onClick={() => setFilterTypeId(String(filterTypeId) === String(it.id) ? '' : String(it.id))}
                >
                  <IconNote className="inv-instr-type-icon" aria-hidden />
                  <span className="inv-instr-type-name">{it.name}</span>
                  <span className="inv-tree-count">{typeCounts[it.id] || 0}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── Right: content ── */}
        <div className="inv-instr-content">

          {/* Toolbar: count, export, view toggle */}
          <div className="inv-instr-toolbar">
            <span className="inv-instr-toolbar-count">
              {loading ? '…' : `${instruments.length} ${t('inventoryPage.filterTypeAll').toLowerCase()}`}
            </span>
            <div className="inv-instr-toolbar-actions">
              {instruments.length > 0 && (
                <button
                  type="button"
                  className="inv-export-btn"
                  onClick={async () => {
                    if (!token || !association) return
                    const { instruments: all } = await fetchInventoryInstruments(token, association.slug, {
                      per_page: 5000,
                      search: searchInput?.trim() || undefined,
                      instrument_type_id: filterTypeId || undefined,
                    })
                    onExportInstruments(all, t)
                  }}
                  title={t('inventoryPage.exportCsv')}
                >
                  <IconDownload aria-hidden />
                  <span>{t('inventoryPage.exportCsv')}</span>
                </button>
              )}
              <div className="inv-view-toggle">
              <button
                type="button"
                className={`inv-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                onClick={() => setViewMode('list')}
                title={t('inventoryPage.viewList')}
              >
                <IconList />
              </button>
              <button
                type="button"
                className={`inv-view-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                onClick={() => setViewMode('grid')}
                title={t('inventoryPage.viewGrid')}
              >
                <IconGrid />
              </button>
            </div>
            </div>
          </div>

          {loading ? (
            viewMode === 'list' ? (
              <div className="inv-list-skeleton">
                {[1, 2, 3, 4, 5].map((i) => <div key={i} className="inv-list-skeleton-row" />)}
              </div>
            ) : (
              <div className="inv-loading">
                {[1, 2, 3].map((i) => <div key={i} className="inv-loading-card" />)}
              </div>
            )
          ) : instruments.length === 0 ? (
            <div className="inv-empty">
              <div className="inv-empty-icon"><IconNote aria-hidden /></div>
              <p className="inv-empty-title">{t('inventoryPage.instrumentsEmptyTitle')}</p>
              <p className="inv-empty-desc">{t('inventoryPage.instrumentsEmptyDesc')}</p>
              {isAdmin && (
                <button type="button" className="inv-add-btn inv-add-btn--empty" onClick={handleAdd}>
                  <IconPlus aria-hidden /><span>{t('inventoryPage.addInstrument')}</span>
                </button>
              )}
            </div>
          ) : viewMode === 'list' ? (
            <div className="inv-instruments-list">
              <div className="inv-list-header">
                <span className="inv-list-col inv-list-col--num">#</span>
                <span className="inv-list-col inv-list-col--name">{t('inventoryPage.colName')}</span>
                <span className="inv-list-col inv-list-col--brand">{t('inventoryPage.colBrand')}</span>
                <span className="inv-list-col inv-list-col--serial">{t('inventoryPage.colSerial')}</span>
                <span className="inv-list-col inv-list-col--year">{t('inventoryPage.colYear')}</span>
                <span className="inv-list-col inv-list-col--member">{t('inventoryPage.colMember')}</span>
                {isAdmin && <span className="inv-list-col inv-list-col--actions" />}
              </div>
              {instruments.map((instr) => (
                <InstrumentRow
                  key={instr.id}
                  instrument={instr}
                  isAdmin={isAdmin}
                  t={t}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          ) : (
            <div className="inv-instruments-grid">
              {instruments.map((instr) => (
                <InstrumentCard
                  key={instr.id}
                  instrument={instr}
                  isAdmin={isAdmin}
                  t={t}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onUploadFile={handleUploadFile}
                  onDeleteFile={handleDeleteFile}
                />
              ))}
            </div>
          )}

          {pagination && pagination.total > 0 && (
            <div className="inv-pagination">
              <div className="inv-pagination-perpage">
                <label htmlFor="inv-perpage" className="inv-pagination-label">{t('membersPage.perPage')}</label>
                <select
                  id="inv-perpage"
                  className="inv-pagination-select"
                  value={perPage}
                  onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1) }}
                >
                  {[10, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <span className="inv-pagination-info">
                {t('membersPage.paginationInfo', {
                  from: pagination.from ?? 0,
                  to: pagination.to ?? 0,
                  total: pagination.total ?? 0,
                })}
              </span>
              <div className="inv-pagination-nav">
                <button type="button" className="inv-pagination-btn" disabled={pagination.current_page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))} aria-label={t('membersPage.prevPage')}>
                  <IconChevronLeft />
                </button>
                <span className="inv-pagination-pages">{pagination.current_page} / {pagination.last_page}</span>
                <button type="button" className="inv-pagination-btn" disabled={pagination.current_page >= pagination.last_page}
                  onClick={() => setPage((p) => Math.min(pagination.last_page, p + 1))} aria-label={t('membersPage.nextPage')}>
                  <IconChevronRightSmall />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <InventoryInstrumentModal
          instrument={editingInstrument}
          instrumentTypes={instrumentTypes}
          members={members}
          onClose={handleCloseModal}
          onSave={handleSave}
          onDeleteFile={handleModalDeleteFile}
          loading={modalLoading}
          error={modalError}
        />
      )}
    </div>
  )
}

// ─── Instrument List Row ──────────────────────────────────────────────────────

function InstrumentRow({ instrument, isAdmin, t, onEdit, onDelete }) {
  const photos = (instrument.files || []).filter((f) => f.type === 'photo')
  const coverPhoto = photos[0]

  return (
    <div className="inv-list-row" role="row">
      {/* Number */}
      <div className="inv-list-col inv-list-col--num">
        {instrument.number
          ? <span className="inv-list-num">#{instrument.number}</span>
          : <span className="inv-list-num inv-list-num--empty">—</span>
        }
      </div>

      {/* Avatar + name + type */}
      <div className="inv-list-col inv-list-col--name">
        <div className="inv-list-avatar">
          {coverPhoto
            ? <img src={getStorageUrl(coverPhoto.url)} alt={instrument.name} className="inv-list-avatar-img" />
            : <div className="inv-list-avatar-placeholder"><IconNote /></div>
          }
        </div>
        <div className="inv-list-name-wrap">
          <span className="inv-list-name">{instrument.name}</span>
          {instrument.instrument_type && (
            <span className="inv-list-type">{instrument.instrument_type.name}</span>
          )}
        </div>
      </div>

      {/* Brand */}
      <div className="inv-list-col inv-list-col--brand">
        <span className="inv-list-text">{instrument.brand || <span className="inv-list-dash">—</span>}</span>
      </div>

      {/* Serial */}
      <div className="inv-list-col inv-list-col--serial">
        <span className="inv-list-text inv-list-text--mono">
          {instrument.serial_number || <span className="inv-list-dash">—</span>}
        </span>
      </div>

      {/* Year */}
      <div className="inv-list-col inv-list-col--year">
        <span className="inv-list-text">{instrument.purchase_year || <span className="inv-list-dash">—</span>}</span>
      </div>

      {/* Assigned member */}
      <div className="inv-list-col inv-list-col--member">
        {(instrument.assigned_member || instrument.assigned_custom_name) ? (
          <span className="inv-list-member">
            <IconUser className="inv-list-member-icon" aria-hidden />
            {instrument.assigned_member?.name || instrument.assigned_custom_name}
          </span>
        ) : (
          <span className="inv-list-dash">—</span>
        )}
      </div>

      {/* Actions */}
      {isAdmin && (
        <div className="inv-list-col inv-list-col--actions">
          <button type="button" className="inv-action-btn inv-action-btn--edit" onClick={() => onEdit(instrument)} title={t('inventoryPage.edit')}>
            <IconEdit />
          </button>
          <button type="button" className="inv-action-btn inv-action-btn--delete" onClick={() => onDelete(instrument)} title={t('inventoryPage.delete')}>
            <IconTrash />
          </button>
        </div>
      )}
    </div>
  )
}

function InstrumentCard({ instrument, isAdmin, t, onEdit, onDelete }) {
  const [lightbox, setLightbox] = useState(null) // index or null
  const photos = (instrument.files || []).filter((f) => f.type === 'photo')
  const docs = (instrument.files || []).filter((f) => f.type === 'file')
  const coverPhoto = photos[0]

  return (
    <>
    <article className="inv-instrument-card">
      {/* Cover — click opens lightbox */}
      <div
        className={`inv-instrument-card-cover ${photos.length > 0 ? 'inv-instrument-card-cover--clickable' : ''}`}
        onClick={() => photos.length > 0 && setLightbox(0)}
        role={photos.length > 0 ? 'button' : undefined}
        tabIndex={photos.length > 0 ? 0 : undefined}
        onKeyDown={(e) => e.key === 'Enter' && photos.length > 0 && setLightbox(0)}
        aria-label={photos.length > 0 ? t('inventoryPage.viewPhotos') : undefined}
      >
        {coverPhoto ? (
          <>
            <img src={getStorageUrl(coverPhoto.url)} alt={instrument.name} className="inv-instrument-card-img" />
            {photos.length > 1 && (
              <span className="inv-instrument-card-photo-count">
                <IconPhoto aria-hidden /> {photos.length}
              </span>
            )}
          </>
        ) : (
          <div className="inv-instrument-card-no-img">
            <IconNote aria-hidden />
          </div>
        )}
        {instrument.number && (
          <span className="inv-instrument-card-number">#{instrument.number}</span>
        )}
      </div>

      <div className="inv-instrument-card-body">
        <div className="inv-instrument-card-header">
          <div>
            <h3 className="inv-instrument-card-name">{instrument.name}</h3>
            {instrument.instrument_type && (
              <span className="inv-instrument-card-type">{instrument.instrument_type.name}</span>
            )}
          </div>
          {isAdmin && (
            <div className="inv-instrument-card-actions">
              <button type="button" className="inv-action-btn inv-action-btn--edit" onClick={() => onEdit(instrument)} title={t('inventoryPage.edit')}>
                <IconEdit />
              </button>
              <button type="button" className="inv-action-btn inv-action-btn--delete" onClick={() => onDelete(instrument)} title={t('inventoryPage.delete')}>
                <IconTrash />
              </button>
            </div>
          )}
        </div>

        {(instrument.brand || instrument.serial_number || instrument.purchase_year) && (
          <div className="inv-instrument-card-meta">
            {instrument.brand && <span className="inv-instrument-meta-tag">{instrument.brand}</span>}
            {instrument.serial_number && <span className="inv-instrument-meta-tag">S/N: {instrument.serial_number}</span>}
            {instrument.purchase_year && <span className="inv-instrument-meta-tag">{instrument.purchase_year}</span>}
          </div>
        )}

        {(instrument.assigned_member || instrument.assigned_custom_name) && (
          <div className="inv-instrument-card-assigned">
            <IconUser className="inv-instrument-assigned-icon" aria-hidden />
            <span>{instrument.assigned_member?.name || instrument.assigned_custom_name}</span>
          </div>
        )}

        {instrument.description && (
          <p className="inv-instrument-card-desc">{instrument.description}</p>
        )}

        {instrument.custom_attributes?.length > 0 && (
          <div className="inv-instrument-card-attrs">
            {instrument.custom_attributes.map((attr, i) => (
              <span key={i} className="inv-attr-tag">
                <strong>{attr.label}:</strong> {attr.value || '—'}
              </span>
            ))}
          </div>
        )}

        {docs.length > 0 && (
          <div className="inv-files-docs">
            {docs.map((f) => (
              <div key={f.id} className="inv-file-doc">
                <IconPaperclip aria-hidden />
                <a href={getStorageUrl(f.url)} target="_blank" rel="noopener noreferrer">{f.original_name}</a>
              </div>
            ))}
          </div>
        )}

      </div>
    </article>

    {/* Lightbox */}
    {lightbox !== null && photos.length > 0 && (
      <ImageLightbox photos={photos} startIndex={lightbox} onClose={() => setLightbox(null)} />
    )}
    </>
  )
}

// ─── Categories Section — two-panel layout ────────────────────────────────────

function CategoriesSection({ hook, isAdmin, t, association, token, onExportItems }) {
  const {
    categories, loading,
    expandedCategoryId, toggleCategory, categoryItems, categoryPagination, itemsLoading,
    changeCategoryPage,
    editingCategory, showCategoryModal, categoryModalParent, categoryModalLoading, categoryModalError,
    handleAddCategory, handleEditCategory, handleCloseCategoryModal, handleSaveCategory, handleDeleteCategory,
    editingItem, showItemModal, itemModalCategory, itemModalLoading, itemModalError,
    handleAddItem, handleEditItem, handleCloseItemModal, handleSaveItem, handleDeleteItem,
    handleUploadItemFile, handleDeleteItemFile,
  } = hook

  // Derive the selected category object (root or sub) for the right panel
  const selectedCategory = (() => {
    if (!expandedCategoryId) return null
    for (const cat of categories) {
      if (cat.id === expandedCategoryId) return cat
      for (const sub of (cat.children || [])) {
        if (sub.id === expandedCategoryId) return { ...sub, _parentName: cat.name }
      }
    }
    return null
  })()

  const selectedItems = expandedCategoryId ? (categoryItems[expandedCategoryId] || []) : []
  // Lista lista para restaurar el scroll: categorías cargadas y, si hay una abierta, sus artículos.
  useScrollRestoration(!loading && (!expandedCategoryId || categoryItems[expandedCategoryId] !== undefined))
  const selectedLoading = expandedCategoryId ? (itemsLoading[expandedCategoryId] ?? false) : false

  if (loading) {
    return (
      <div className="inv-section">
        <div className="inv-loading">
          {[1, 2, 3].map((i) => <div key={i} className="inv-loading-card" />)}
        </div>
      </div>
    )
  }

  if (categories.length === 0) {
    return (
      <div className="inv-section">
        <div className="inv-empty">
          <div className="inv-empty-icon"><IconTag aria-hidden /></div>
          <p className="inv-empty-title">{t('inventoryPage.categoriesEmptyTitle')}</p>
          <p className="inv-empty-desc">{t('inventoryPage.categoriesEmptyDesc')}</p>
          {isAdmin && (
            <button type="button" className="inv-add-btn inv-add-btn--empty" onClick={() => handleAddCategory()}>
              <IconPlus aria-hidden />
              <span>{t('inventoryPage.addCategory')}</span>
            </button>
          )}
        </div>
        {showCategoryModal && (
          <InventoryCategoryModal category={editingCategory} parent={categoryModalParent} onClose={handleCloseCategoryModal} onSave={handleSaveCategory} loading={categoryModalLoading} error={categoryModalError} />
        )}
      </div>
    )
  }

  return (
    <div className="inv-section">
      <div className="inv-cat-layout">

        {/* ── Left: category tree ── */}
        <div className="inv-cat-tree">
          <div className="inv-cat-tree-header">
            {isAdmin && (
              <button type="button" className="inv-add-btn inv-cat-add-btn" onClick={() => handleAddCategory()}>
                <IconPlus aria-hidden />
                <span>{t('inventoryPage.addCategory')}</span>
              </button>
            )}
            {categories.length > 0 && (
              <button
                type="button"
                className="inv-export-btn inv-cat-export-btn"
                onClick={async () => {
                  if (!token || !association) return
                  const cats = await fetchInventoryCategories(token, association.slug)
                  const allItems = []
                  const flatCats = []
                  for (const root of cats) {
                    flatCats.push({ ...root, _path: root.name })
                    for (const sub of root.children || []) {
                      flatCats.push({ ...sub, _path: `${root.name} > ${sub.name}` })
                    }
                  }
                  for (const cat of flatCats) {
                    const { items } = await fetchInventoryItems(token, association.slug, cat.id, { per_page: 5000 })
                    for (const it of items) {
                      allItems.push({ ...it, _category_name: cat._path })
                    }
                  }
                  onExportItems(allItems, t)
                }}
                title={t('inventoryPage.exportCsv')}
              >
                <IconDownload aria-hidden />
                <span>{t('inventoryPage.exportCsv')}</span>
              </button>
            )}
          </div>

          <div className="inv-cat-tree-list">
            {categories.map((cat) => {
              const isRootSelected = expandedCategoryId === cat.id
              const hasChildren = (cat.children || []).length > 0
              const childSelected = (cat.children || []).some((c) => c.id === expandedCategoryId)
              const isOpen = isRootSelected || childSelected

              return (
                <div key={cat.id} className="inv-tree-group">
                  {/* Root category row */}
                  <div className={`inv-tree-row inv-tree-row--root ${isRootSelected ? 'is-selected' : ''}`}>
                    <button
                      type="button"
                      className="inv-tree-btn"
                      onClick={() => toggleCategory(cat.id)}
                      title={cat.name}
                    >
                      {cat.icon
                        ? <span className="inv-tree-icon" aria-hidden>{cat.icon}</span>
                        : <IconTag className="inv-tree-icon-default" aria-hidden />
                      }
                      <span className="inv-tree-name">{cat.name}</span>
                      <span className="inv-tree-count">{cat.items_count ?? 0}</span>
                      {hasChildren && (
                        isOpen
                          ? <IconChevronDown className="inv-tree-chevron" aria-hidden />
                          : <IconChevronRight className="inv-tree-chevron" aria-hidden />
                      )}
                    </button>
                    {isAdmin && (
                      <div className="inv-tree-actions">
                        <button type="button" className="inv-tree-act inv-tree-act--sub" onClick={() => handleAddCategory(cat)} title={t('inventoryPage.addSubcategory')}>
                          <IconPlus />
                        </button>
                        <button type="button" className="inv-tree-act inv-tree-act--edit" onClick={() => handleEditCategory(cat)} title={t('inventoryPage.edit')}>
                          <IconEdit />
                        </button>
                        <button type="button" className="inv-tree-act inv-tree-act--delete" onClick={() => handleDeleteCategory(cat)} title={t('inventoryPage.delete')}>
                          <IconTrash />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Subcategory rows */}
                  {isOpen && hasChildren && (
                    <div className="inv-tree-children">
                      {(cat.children || []).map((sub) => {
                        const isSubSelected = expandedCategoryId === sub.id
                        return (
                          <div key={sub.id} className={`inv-tree-row inv-tree-row--sub ${isSubSelected ? 'is-selected' : ''}`}>
                            <button
                              type="button"
                              className="inv-tree-btn"
                              onClick={() => toggleCategory(sub.id)}
                              title={sub.name}
                            >
                              {sub.icon
                                ? <span className="inv-tree-icon" aria-hidden>{sub.icon}</span>
                                : <IconTag className="inv-tree-icon-default" aria-hidden />
                              }
                              <span className="inv-tree-name">{sub.name}</span>
                              <span className="inv-tree-count">{sub.items_count ?? 0}</span>
                            </button>
                            {isAdmin && (
                              <div className="inv-tree-actions">
                                <button type="button" className="inv-tree-act inv-tree-act--edit" onClick={() => handleEditCategory(sub)} title={t('inventoryPage.edit')}>
                                  <IconEdit />
                                </button>
                                <button type="button" className="inv-tree-act inv-tree-act--delete" onClick={() => handleDeleteCategory(sub)} title={t('inventoryPage.delete')}>
                                  <IconTrash />
                                </button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>

        {/* ── Right: items panel ── */}
        <div className="inv-cat-panel">
          {!selectedCategory ? (
            <div className="inv-cat-panel-empty">
              <IconTag aria-hidden />
              <p>{t('inventoryPage.selectCategoryHint')}</p>
            </div>
          ) : (
            <>
              <div className="inv-cat-panel-header">
                <div className="inv-cat-panel-title">
                  {selectedCategory.icon && (
                    <span className="inv-cat-panel-icon" aria-hidden>{selectedCategory.icon}</span>
                  )}
                  <div>
                    <h3 className="inv-cat-panel-name">{selectedCategory.name}</h3>
                    {selectedCategory._parentName && (
                      <span className="inv-cat-panel-parent">
                        <IconTag aria-hidden /> {selectedCategory._parentName}
                      </span>
                    )}
                  </div>
                </div>
                {/* Only show add button for subcategories or root categories without children */}
                {isAdmin && (selectedCategory._parentName || !(selectedCategory.children?.length > 0)) && (
                  <button type="button" className="inv-add-btn inv-add-btn--sm" onClick={() => handleAddItem(selectedCategory)}>
                    <IconPlus aria-hidden />
                    <span>{t('inventoryPage.addItem')}</span>
                  </button>
                )}
              </div>

              {/* ROOT category with children → grouped view */}
              {!selectedCategory._parentName && (selectedCategory.children || []).length > 0 ? (
                <div className="inv-cat-panel-grouped">
                  {/* Direct items of root (if any) */}
                  {selectedLoading ? (
                    <div className="inv-cat-panel-loading">
                      {[1, 2].map((i) => <div key={i} className="inv-item-skeleton" />)}
                    </div>
                  ) : selectedItems.length > 0 && (
                    <div className="inv-subcat-group">
                      <div className="inv-subcat-divider">
                        <span className="inv-subcat-divider-name">{selectedCategory.name}</span>
                        <span className="inv-subcat-divider-count">
                          {(categoryPagination[expandedCategoryId]?.total ?? selectedItems.length)}
                        </span>
                        {isAdmin && (
                          <button type="button" className="inv-subcat-add" onClick={() => handleAddItem(selectedCategory)}>
                            <IconPlus aria-hidden /> {t('inventoryPage.addItem')}
                          </button>
                        )}
                      </div>
                      <div className="inv-cat-panel-items">
                        {selectedItems.map((item) => (
                          <ItemCard key={item.id} item={item} category={selectedCategory} isAdmin={isAdmin} t={t}
                            onEdit={handleEditItem} onDelete={handleDeleteItem}
                            onUploadFile={handleUploadItemFile} onDeleteFile={handleDeleteItemFile} />
                        ))}
                      </div>
                      {(() => {
                        const pag = categoryPagination[expandedCategoryId]
                        if (!pag || pag.last_page <= 1) return null
                        return (
                          <div className="inv-pagination inv-pagination--items inv-pagination--compact">
                            <span className="inv-pagination-info">
                              {t('membersPage.paginationInfo', { from: pag.from ?? 0, to: pag.to ?? 0, total: pag.total ?? 0 })}
                            </span>
                            <div className="inv-pagination-nav">
                              <button type="button" className="inv-pagination-btn" disabled={pag.current_page <= 1}
                                onClick={() => changeCategoryPage(expandedCategoryId, pag.current_page - 1)} aria-label={t('membersPage.prevPage')}>
                                <IconChevronLeft />
                              </button>
                              <span className="inv-pagination-pages">{pag.current_page} / {pag.last_page}</span>
                              <button type="button" className="inv-pagination-btn" disabled={pag.current_page >= pag.last_page}
                                onClick={() => changeCategoryPage(expandedCategoryId, pag.current_page + 1)} aria-label={t('membersPage.nextPage')}>
                                <IconChevronRightSmall />
                              </button>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  )}

                  {/* Subcategory groups */}
                  {(selectedCategory.children || []).map((sub) => {
                    const subItems = categoryItems[sub.id] || []
                    const subPag = categoryPagination[sub.id]
                    const subLoading = itemsLoading[sub.id] ?? false
                    return (
                      <div key={sub.id} className="inv-subcat-group">
                        <div className="inv-subcat-divider">
                          {sub.icon && <span className="inv-subcat-divider-icon" aria-hidden>{sub.icon}</span>}
                          <span className="inv-subcat-divider-name">{sub.name}</span>
                          <span className="inv-subcat-divider-count">{subPag?.total ?? subItems.length}</span>
                          {isAdmin && (
                            <button type="button" className="inv-subcat-add" onClick={() => handleAddItem(sub)}>
                              <IconPlus aria-hidden /> {t('inventoryPage.addItem')}
                            </button>
                          )}
                        </div>
                        {subLoading ? (
                          <div className="inv-cat-panel-loading">
                            {[1, 2].map((i) => <div key={i} className="inv-item-skeleton" />)}
                          </div>
                        ) : subItems.length === 0 ? (
                          <p className="inv-subcat-empty">{t('inventoryPage.itemsEmpty')}</p>
                        ) : (
                          <>
                            <div className="inv-cat-panel-items">
                              {subItems.map((item) => (
                                <ItemCard key={item.id} item={item} category={sub} isAdmin={isAdmin} t={t}
                                  onEdit={handleEditItem} onDelete={handleDeleteItem}
                                  onUploadFile={handleUploadItemFile} onDeleteFile={handleDeleteItemFile} />
                              ))}
                            </div>
                            {subPag && subPag.last_page > 1 && (
                              <div className="inv-pagination inv-pagination--items inv-pagination--compact">
                                <span className="inv-pagination-info">
                                  {t('membersPage.paginationInfo', { from: subPag.from ?? 0, to: subPag.to ?? 0, total: subPag.total ?? 0 })}
                                </span>
                                <div className="inv-pagination-nav">
                                  <button type="button" className="inv-pagination-btn" disabled={subPag.current_page <= 1}
                                    onClick={() => changeCategoryPage(sub.id, subPag.current_page - 1)} aria-label={t('membersPage.prevPage')}>
                                    <IconChevronLeft />
                                  </button>
                                  <span className="inv-pagination-pages">{subPag.current_page} / {subPag.last_page}</span>
                                  <button type="button" className="inv-pagination-btn" disabled={subPag.current_page >= subPag.last_page}
                                    onClick={() => changeCategoryPage(sub.id, subPag.current_page + 1)} aria-label={t('membersPage.nextPage')}>
                                    <IconChevronRightSmall />
                                  </button>
                                </div>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    )
                  })}
                </div>
              ) : (
                /* SUBCATEGORY or root without children → flat list */
                selectedLoading ? (
                  <div className="inv-cat-panel-loading">
                    {[1, 2, 3].map((i) => <div key={i} className="inv-item-skeleton" />)}
                  </div>
                ) : selectedItems.length === 0 ? (
                  <div className="inv-cat-panel-items-empty">
                    <p>{t('inventoryPage.itemsEmpty')}</p>
                    {isAdmin && (
                      <button type="button" className="inv-add-btn inv-add-btn--sm" onClick={() => handleAddItem(selectedCategory)}>
                        <IconPlus aria-hidden />
                        <span>{t('inventoryPage.addItem')}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="inv-cat-panel-items">
                      {selectedItems.map((item) => (
                        <ItemCard
                          key={item.id}
                          item={item}
                          category={selectedCategory}
                          isAdmin={isAdmin}
                          t={t}
                          onEdit={handleEditItem}
                          onDelete={handleDeleteItem}
                          onUploadFile={handleUploadItemFile}
                          onDeleteFile={handleDeleteItemFile}
                        />
                      ))}
                    </div>
                    {(() => {
                      const pag = categoryPagination[expandedCategoryId]
                      if (!pag || pag.last_page <= 1) return null
                      return (
                        <div className="inv-pagination inv-pagination--items">
                          <span className="inv-pagination-info">
                            {t('membersPage.paginationInfo', { from: pag.from ?? 0, to: pag.to ?? 0, total: pag.total ?? 0 })}
                          </span>
                          <div className="inv-pagination-nav">
                            <button type="button" className="inv-pagination-btn" disabled={pag.current_page <= 1}
                              onClick={() => changeCategoryPage(expandedCategoryId, pag.current_page - 1)} aria-label={t('membersPage.prevPage')}>
                              <IconChevronLeft />
                            </button>
                            <span className="inv-pagination-pages">{pag.current_page} / {pag.last_page}</span>
                            <button type="button" className="inv-pagination-btn" disabled={pag.current_page >= pag.last_page}
                              onClick={() => changeCategoryPage(expandedCategoryId, pag.current_page + 1)} aria-label={t('membersPage.nextPage')}>
                              <IconChevronRightSmall />
                            </button>
                          </div>
                        </div>
                      )
                    })()}
                  </>
                )
              )}
            </>
          )}
        </div>
      </div>

      {showCategoryModal && (
        <InventoryCategoryModal category={editingCategory} parent={categoryModalParent} onClose={handleCloseCategoryModal} onSave={handleSaveCategory} loading={categoryModalLoading} error={categoryModalError} />
      )}
      {showItemModal && (
        <InventoryItemModal item={editingItem} category={itemModalCategory} categories={categories} onClose={handleCloseItemModal} onSave={handleSaveItem} loading={itemModalLoading} error={itemModalError} onUploadFile={handleUploadItemFile} onDeleteFile={handleDeleteItemFile} />
      )}
    </div>
  )
}

function ItemCard({ item, category, isAdmin, t, onEdit, onDelete, onUploadFile, onDeleteFile }) {
  const [expanded, setExpanded] = useState(false)
  const photos = (item.files || []).filter((f) => f.type === 'photo')
  const docs = (item.files || []).filter((f) => f.type === 'file')
  const coverPhoto = photos[0]

  const handleFileInput = (type) => (e) => {
    const file = e.target.files?.[0]
    if (file) onUploadFile(item, category, file, type)
    e.target.value = ''
  }

  return (
    <div className="inv-item">
      {coverPhoto && (
        <div className="inv-item-cover">
          <img src={getStorageUrl(coverPhoto.url)} alt={item.name} className="inv-item-img" />
        </div>
      )}
      <div className="inv-item-body">
        <div className="inv-item-header">
          <div>
            <span className="inv-item-name">{item.name}</span>
            {item.brand && <span className="inv-item-brand">{item.brand}</span>}
          </div>
          <div className="inv-item-right">
            {item.quantity > 1 && (
              <span className="inv-item-qty">×{item.quantity}</span>
            )}
            {isAdmin && (
              <div className="inv-category-actions">
                <button
                  type="button"
                  className="inv-action-btn inv-action-btn--edit"
                  onClick={() => onEdit(item, category)}
                  title={t('inventoryPage.edit')}
                >
                  <IconEdit />
                </button>
                <button
                  type="button"
                  className="inv-action-btn inv-action-btn--delete"
                  onClick={() => onDelete(item, category)}
                  title={t('inventoryPage.delete')}
                >
                  <IconTrash />
                </button>
              </div>
            )}
          </div>
        </div>

        {item.description && <p className="inv-item-desc">{item.description}</p>}
        {item.custom_attributes?.length > 0 && (
          <div className="inv-item-attrs">
            {item.custom_attributes.map((attr, i) => (
              <span key={i} className="inv-attr-tag"><strong>{attr.label}:</strong> {attr.value || '—'}</span>
            ))}
          </div>
        )}
        {(item.files || []).length > 0 && (
          <button type="button" className="inv-files-toggle inv-files-toggle--sm" onClick={() => setExpanded((o) => !o)}>
            <IconPhoto aria-hidden />
            <span>{t('inventoryPage.files')} ({item.files.length})</span>
            {expanded ? <IconChevronDown aria-hidden /> : <IconChevronRight aria-hidden />}
          </button>
        )}
        {expanded && (
          <div className="inv-files-panel">
            {photos.length > 0 && (
              <div className="inv-files-photos">
                {photos.map((f) => (
                  <div key={f.id} className="inv-file-photo-wrap">
                    <img src={getStorageUrl(f.url)} alt={f.original_name} className="inv-file-photo" />
                    {isAdmin && (
                      <button type="button" className="inv-file-delete" onClick={() => onDeleteFile(item, category, f.id)}>
                        <IconTrash />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {docs.map((f) => (
              <div key={f.id} className="inv-file-doc">
                <IconPaperclip aria-hidden />
                <a href={getStorageUrl(f.url)} target="_blank" rel="noopener noreferrer">{f.original_name}</a>
                {isAdmin && (
                  <button type="button" className="inv-file-delete" onClick={() => onDeleteFile(item, category, f.id)}>
                    <IconTrash />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {isAdmin && (
          <div className="inv-files-upload">
            <label className="inv-upload-btn">
              <IconPhoto aria-hidden />
              <input type="file" accept="image/*" hidden onChange={handleFileInput('photo')} />
            </label>
            <label className="inv-upload-btn">
              <IconPaperclip aria-hidden />
              <input type="file" hidden onChange={handleFileInput('file')} />
            </label>
          </div>
        )}
      </div>
    </div>
  )
}
