
import { useEffect, useState } from 'react'
import './Profile.css'

const categoryNames = {
  1: 'Textbooks',
  2: 'Electronics',
  3: 'Clothing',
  4: 'Furniture',
  5: 'Other'
}

const categoryIcons = {
  Textbooks: '📚',
  Electronics: '💻',
  Clothing: '🧥',
  Furniture: '🪑',
  Other: '📦'
}

function Profile({ profileId = null, onBack }) {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Mark as sold
  const [sellingId, setSellingId] = useState(null)
  const [soldMessage, setSoldMessage] = useState('')

  const isOwnProfile = profileId === null

  // ============================================
  // MARK A LISTING AS SOLD
  // ============================================

  async function markAsSold(productId) {
    if (sellingId) {
      return // a request is already running
    }

    setSellingId(productId)
    setSoldMessage('')
    setError('')

    try {
      // 1. Get the CSRF token tied to this session.
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to prepare secure request.')
      }

      const { csrfToken } = await csrfResponse.json()

      // 2. Send it in the X-CSRF-Token header.
      //    Only the product ID is sent. The backend
      //    decides everything else.
      const response = await fetch(
        `/api/products/${productId}/sold`,
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: {
            'X-CSRF-Token': csrfToken
          }
        }
      )

      if (response.status === 401) {
        throw new Error('Your session expired. Please log in again.')
      }

      if (response.status === 403) {
        throw new Error('Security check failed. Please refresh and try again.')
      }

      if (response.status === 404) {
        throw new Error('This listing is no longer available.')
      }

      if (!response.ok) {
        throw new Error('Unable to mark the listing as sold.')
      }

      // 3. Remove the sold item from the list on screen.
      setProfile(previous => ({
        ...previous,
        products: previous.products.filter(
          product => product.id !== productId
        )
      }))

      setSoldMessage('Listing marked as sold.')
    } catch (error) {
      setError(error.message)
    } finally {
      setSellingId(null)
    }
  }

  useEffect(() => {
    let active = true

    async function fetchProfile() {
      setLoading(true)
      setError('')
      setProfile(null)

      const url = isOwnProfile
        ? '/api/profiles/me'
        : `/api/profiles/${profileId}`

      try {
        const response = await fetch(url, {
          credentials: 'same-origin',
          cache: 'no-store'
        })

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error(
              'Please log in to view profiles.'
            )
          }

          if (response.status === 404) {
            throw new Error('Profile not found.')
          }

          throw new Error('Unable to load profile.')
        }

        const data = await response.json()

        if (active) {
          setProfile(data)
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

    fetchProfile()

    return () => {
      active = false
    }
  }, [profileId, isOwnProfile])

  return (
    <main className="profile-page">
      <section className="profile-panel">

        <button
          type="button"
          className="profile-back-button"
          onClick={onBack}
        >
          ← Back to Marketplace
        </button>

        {loading && (
          <p>Loading profile...</p>
        )}

        {error && (
          <p className="register-error" role="alert">
            {error}
          </p>
        )}

        {soldMessage && (
          <p className="product-success" role="status">
            {soldMessage}
          </p>
        )}

        {!loading && profile && (
          <>
            <div className="profile-header">
              <div
                className="profile-avatar"
                aria-hidden="true"
              >
                {String(profile.user.name || 'S')
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div>
                <h1>
                  {isOwnProfile
                    ? 'My Profile'
                    : 'Student Profile'}
                </h1>

                <h2>{profile.user.name}</h2>

                {isOwnProfile && (
                  <p className="profile-private-email">
                    <strong>Email:</strong>{' '}
                    {profile.user.email}
                  </p>
                )}

                <p>
                  {profile.products.length}{' '}
                  active listing
                  {profile.products.length === 1
                    ? ''
                    : 's'}
                </p>
              </div>
            </div>

            <div className="profile-listings">
              <h2>Active Listings</h2>

              {profile.products.length === 0 ? (
                <p>
                  This student has no active listings.
                </p>
              ) : (
                <div className="profile-product-grid">
                  {profile.products.map(product => {
                    const productCategory =
                      categoryNames[product.category_id] ||
                      'Other'

                    return (
                      <article
                        className="profile-product-card"
                        key={product.id}
                      >
                        {/* Product image */}
                        {product.image_filename ? (
                          <img
                            src={`/api/product-images/${product.id}`}
                            alt={product.title}
                            className="profile-product-image"
                            loading="lazy"
                          />
                        ) : (
                          <div
                            className="profile-product-placeholder"
                            aria-label="No product photo"
                          >
                            {categoryIcons[productCategory]}
                          </div>
                        )}

                        <span className="product-category">
                          {productCategory}
                        </span>

                        <h3>{product.title}</h3>

                        <p className="profile-product-price">
                          £{Number(product.price).toFixed(2)}
                        </p>

                        <p>
                          <strong>Condition:</strong>{' '}
                          {product.condition}
                        </p>

                        <p className="product-description">
                          {product.description}
                        </p>

                        {/* Only shown on your own profile. */}
                        {isOwnProfile && (
                          <button
                            type="button"
                            onClick={() => markAsSold(product.id)}
                            disabled={sellingId !== null}
                          >
                            {sellingId === product.id
                              ? 'Marking as sold...'
                              : 'Mark as Sold'}
                          </button>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  )
}

export default Profile