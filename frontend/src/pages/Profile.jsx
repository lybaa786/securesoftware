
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

  const isOwnProfile = profileId === null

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