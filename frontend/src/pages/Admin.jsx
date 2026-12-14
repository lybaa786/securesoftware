
import { useEffect, useState } from 'react'
import './Admin.css'

function Admin({ onBack }) {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Moderation
  const [listings, setListings] = useState([])
  const [removingId, setRemovingId] = useState(null)
  const [moderationMessage, setModerationMessage] = useState('')

  // ============================================
  // LOAD LISTINGS FOR MODERATION
  // ============================================

  useEffect(() => {
    let active = true

    async function loadListings() {
      try {
        const response = await fetch('/api/admin/products', {
          credentials: 'same-origin',
          cache: 'no-store'
        })

        if (!response.ok) {
          throw new Error('Unable to load listings.')
        }

        const data = await response.json()

        if (active && Array.isArray(data.products)) {
          setListings(data.products)
        }
      } catch (error) {
        if (active) {
          setError(error.message)
        }
      }
    }

    loadListings()

    return () => {
      active = false
    }
  }, [])

  // ============================================
  // REMOVE A LISTING
  // ============================================

  async function removeListing(listing) {
    if (removingId) {
      return
    }

    // Ask before a destructive action.
    const confirmed = window.confirm(
      `Remove "${listing.title}" from the marketplace?`
    )

    if (!confirmed) {
      return
    }

    setRemovingId(listing.id)
    setModerationMessage('')
    setError('')

    try {
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to prepare secure request.')
      }

      const { csrfToken } = await csrfResponse.json()

      const response = await fetch(
        `/api/admin/products/${listing.id}/remove`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: {
            'X-CSRF-Token': csrfToken
          }
        }
      )

      if (response.status === 401 || response.status === 403) {
        throw new Error('Administrator permissions are required.')
      }

      if (response.status === 404) {
        throw new Error('This listing was already removed.')
      }

      if (!response.ok) {
        throw new Error('Unable to remove the listing.')
      }

      // Take the removed listing out of the table.
      setListings(previous =>
        previous.filter(item => item.id !== listing.id)
      )

      setModerationMessage(`Removed "${listing.title}".`)
    } catch (error) {
      setError(error.message)
    } finally {
      setRemovingId(null)
    }
  }

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      try {
        const response = await fetch(
          '/api/admin/dashboard',
          {
            credentials: 'same-origin',
            cache: 'no-store'
          }
        )

        if (response.status === 401) {
          throw new Error(
            'Please log in to view the admin dashboard.'
          )
        }

        if (response.status === 403) {
          throw new Error(
            'Access denied. Administrator permissions are required.'
          )
        }

        if (!response.ok) {
          throw new Error(
            'Unable to load admin dashboard.'
          )
        }

        const data = await response.json()

        if (active) {
          setDashboard(data.dashboard)
        }
      } catch (error) {
        if (active) {
          setError(error.message)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadDashboard()

    return () => {
      active = false
    }
  }, [])

  return (
    <main className="admin-page">
      <section className="admin-panel">

        <button
          type="button"
          className="admin-back-button"
          onClick={onBack}
        >
          ← Back to Marketplace
        </button>

        <h1>Admin Dashboard</h1>

        <p className="admin-subtitle">
          Student Marketplace administration
        </p>

        {loading && (
          <p>Loading dashboard...</p>
        )}

        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}

        {!loading && dashboard && (
          <div className="admin-stats-grid">

            <article className="admin-stat-card">
              <h2>Total Users</h2>
              <p>{dashboard.totalUsers}</p>
            </article>

            <article className="admin-stat-card">
              <h2>Students</h2>
              <p>{dashboard.totalStudents}</p>
            </article>

            <article className="admin-stat-card">
              <h2>Administrators</h2>
              <p>{dashboard.totalAdmins}</p>
            </article>

            <article className="admin-stat-card">
              <h2>Active Listings</h2>
              <p>{dashboard.activeListings}</p>
            </article>

          </div>
        )}

        {/* ======================================
            LISTING MODERATION
            ====================================== */}

        <section className="admin-moderation">
          <h2>Listings</h2>

          {moderationMessage && (
            <p className="product-success" role="status">
              {moderationMessage}
            </p>
          )}

          {listings.length === 0 ? (
            <p>No listings to moderate.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th>Seller</th>
                    <th>Email</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {listings.map(listing => (
                    <tr key={listing.id}>
                      <td>{listing.id}</td>
                      <td>{listing.title}</td>
                      <td>£{Number(listing.price).toFixed(2)}</td>
                      <td>{listing.status}</td>
                      <td>{listing.seller_name}</td>
                      <td>{listing.seller_email}</td>
                      <td>
                        <button
                          type="button"
                          className="admin-remove-button"
                          onClick={() => removeListing(listing)}
                          disabled={removingId !== null}
                        >
                          {removingId === listing.id
                            ? 'Removing...'
                            : 'Remove'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="admin-security-note">
          Access to dashboard data is verified by
          the backend using your authenticated
          session and PostgreSQL account role.
        </p>

      </section>
    </main>
  )
}

export default Admin
