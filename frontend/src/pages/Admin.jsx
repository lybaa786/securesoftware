
import { useEffect, useState } from 'react'
import './Admin.css'

function Admin({ onBack }) {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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
