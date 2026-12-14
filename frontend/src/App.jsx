
import { useCallback, useEffect, useState } from 'react'
import Register from './pages/Register'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import ProductFeedback from './pages/ProductFeedback'
import Admin from './pages/Admin'

import Chat from './pages/Chat'
import Wallet from './pages/Wallet'
import BuyWithWallet from './components/BuyWithWallet'

import './App.css'
import './AddProduct.css'

// ============================================
// CATEGORIES
// ============================================

const categoryNames = {
  1: 'Textbooks',
  2: 'Electronics',
  3: 'Clothing',
  4: 'Furniture',
  5: 'Other'
}

const categories = [
  'All',
  'Textbooks',
  'Electronics',
  'Clothing',
  'Furniture',
  'Other'
]

const categoryIcons = {
  Textbooks: '📚',
  Electronics: '💻',
  Clothing: '🧥',
  Furniture: '🪑',
  Other: '📦'
}

const initialProductForm = {
  title: '',
  description: '',
  price: '',
  category_id: '1',
  condition: 'Good'
}

const MAX_IMAGE_SIZE = 2 * 1024 * 1024

// ============================================
// MAIN APPLICATION
// ============================================

function App() {

  // Navigation
  const [page, setPage] = useState('home')

  const [selectedProfileId, setSelectedProfileId] =
    useState(null)

  // Search and category filters
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')

  // Chat navigation
const [chatPartnerId, setChatPartnerId] = useState(null)
const [chatListingId, setChatListingId] = useState(null)

  // Marketplace products
  const [products, setProducts] = useState([])
  const [feedbackProductId, setFeedbackProductId] = useState(null)
  const [productsLoading, setProductsLoading] =
    useState(true)
  const [productsError, setProductsError] = useState('')
  const [purchaseNotice, setPurchaseNotice] = useState('')

  // Authentication
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] =
    useState(true)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  // Add Product
  const [productForm, setProductForm] = useState({
    ...initialProductForm
  })

  const [productImage, setProductImage] = useState(null)
  const [imageInputKey, setImageInputKey] = useState(0)

  const [productSaving, setProductSaving] =
    useState(false)

  const [productFormError, setProductFormError] =
    useState('')

  const [productSuccess, setProductSuccess] =
    useState('')

  // ============================================
  // CHECK EXISTING LOGIN SESSION
  // ============================================

  useEffect(() => {
    let active = true

    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', {
          credentials: 'same-origin',
          cache: 'no-store'
        })

        if (response.ok) {
          const data = await response.json()

          if (active) {
            setUser(data.user)
          }
        } else if (active) {
          setUser(null)
        }
      } catch (error) {
        if (active) {
          console.error('Session check failed')
          setUser(null)
        }
      } finally {
        if (active) {
          setCheckingSession(false)
        }
      }
    }

    checkSession()

    return () => {
      active = false
    }
  }, [])

  // ============================================
  // LOAD PRODUCTS FROM POSTGRESQL
  // ============================================

  async function loadProducts() {
    setProductsLoading(true)
    setProductsError('')

    try {
      const response = await fetch('/api/products', {
        credentials: 'same-origin',
        cache: 'no-store'
      })

      if (!response.ok) {
        throw new Error('Unable to load products')
      }

      const data = await response.json()

      if (!Array.isArray(data.products)) {
        throw new Error('Unexpected product response')
      }

      setProducts(data.products)
    } catch (error) {
      setProductsError(
        'Unable to load products. Please refresh the page.'
      )
    } finally {
      setProductsLoading(false)
    }
  }

  const updateProductReviewSummary = useCallback((productId, summary) => {
    setProducts(previous => previous.map(product =>
      String(product.id) === String(productId)
        ? {
            ...product,
            average_rating: summary.average_rating,
            review_count: summary.review_count
          }
        : product
    ))
  }, [])

  useEffect(() => {
    loadProducts()
  }, [])

  // ============================================
  // LOGIN
  // ============================================

  function handleLogin(loggedInUser) {
    setUser(loggedInUser)
    setAuthError('')
    setAuthNotice('')
    setSelectedProfileId(null)
    setPage('home')
  }

  function handleAccountDeleted(message) {
    setUser(null)
    setAuthError('')
    setAuthNotice(message)
    setSelectedProfileId(null)
    setPage('home')
    resetProductForm()
  }

  // ============================================
  // LOGOUT
  // ============================================

  async function handleLogout() {
    if (loggingOut) {
      return
    }

    setLoggingOut(true)
    setAuthError('')

    try {
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to get CSRF token')
      }

      const { csrfToken } = await csrfResponse.json()

      if (!csrfToken) {
        throw new Error('Missing CSRF token')
      }

      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-CSRF-Token': csrfToken
        }
      })

      if (!response.ok) {
        throw new Error('Logout failed')
      }

      setUser(null)
      setPage('home')
      setSelectedProfileId(null)
      setPurchaseNotice('')

      resetProductForm()
    } catch (error) {
      setAuthError(
        'Unable to log out. Please try again.'
      )
    } finally {
      setLoggingOut(false)
    }
  }

  // ============================================
  // PROFILE NAVIGATION
  // ============================================

  function openMyProfile() {
    if (!user) {
      setPage('login')
      return
    }

    setSelectedProfileId(null)
    setPage('profile')
  }

  function openSellerProfile(sellerId) {
    if (!user) {
      setAuthError(
        'Please log in to view seller profiles.'
      )
      setPage('login')
      return
    }

    const id = Number(sellerId)

    if (
      !Number.isSafeInteger(id) ||
      id <= 0
    ) {
      return
    }

    setAuthError('')
    setSelectedProfileId(id)
    setPage('profile')
  }

  // ============================================
  // ADMIN NAVIGATION
  // ============================================

  function openAdminDashboard() {
    if (!user) {
      setPage('login')
      return
    }

    if (user.role !== 'admin') {
      setAuthError(
        'Administrator permissions are required.'
      )
      return
    }

    setAuthError('')
    setPage('admin')
  }

  // ============================================
  // RESET PRODUCT FORM
  // ============================================

  function resetProductForm() {
    setProductForm({
      ...initialProductForm
    })

    setProductImage(null)

    // Reset the actual file input element.
    setImageInputKey(previous => previous + 1)

    setProductFormError('')
    setProductSuccess('')
  }

  // ============================================
  // ADD PRODUCT FORM CHANGES
  // ============================================

  function handleProductChange(event) {
    const { name, value } = event.target

    setProductForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  // ============================================
  // CHOOSE PRODUCT IMAGE
  // ============================================

  function handleImageChange(event) {
    const file = event.target.files?.[0]

    setProductFormError('')
    setProductImage(null)

    if (!file) {
      return
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png'
    ]

    if (!allowedTypes.includes(file.type)) {
      setProductFormError(
        'Please choose a JPG or PNG image.'
      )

      event.target.value = ''
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setProductFormError(
        'Your product photo must not exceed 2 MB.'
      )

      event.target.value = ''
      return
    }

    if (file.size === 0) {
      setProductFormError(
        'The selected image is empty.'
      )

      event.target.value = ''
      return
    }

    setProductImage(file)
  }

  function removeProductImage() {
    setProductImage(null)
    setImageInputKey(previous => previous + 1)
    setProductFormError('')
  }

  // ============================================
  // CREATE PRODUCT WITH OPTIONAL PHOTO
  // ============================================

  async function handleAddProduct(event) {
    event.preventDefault()

    if (!user || productSaving) {
      return
    }

    setProductFormError('')
    setProductSuccess('')

    const title = productForm.title.trim()
    const description = productForm.description.trim()
    const price = Number(productForm.price)
    const categoryId = Number(productForm.category_id)

    if (title.length < 3 || title.length > 150) {
      setProductFormError(
        'Title must be between 3 and 150 characters.'
      )
      return
    }

    if (!description || description.length > 2000) {
      setProductFormError(
        'Enter a description of up to 2000 characters.'
      )
      return
    }

    if (
      productForm.price === '' ||
      !Number.isFinite(price) ||
      price <= 0 ||
      price > 99999999.99
    ) {
      setProductFormError(
        'Enter a price greater than £0.'
      )
      return
    }

    if (!categoryNames[categoryId]) {
      setProductFormError('Select a valid category.')
      return
    }

    const allowedConditions = [
      'New',
      'Like new',
      'Good',
      'Used'
    ]

    if (!allowedConditions.includes(productForm.condition)) {
      setProductFormError('Select a valid condition.')
      return
    }

    setProductSaving(true)

    try {
      // Request a CSRF token before submitting.
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error(
          'Unable to prepare secure request.'
        )
      }

      const csrfData = await csrfResponse.json()

      if (!csrfData.csrfToken) {
        throw new Error('Security token is missing.')
      }

      let requestBody
      const headers = {
        'X-CSRF-Token': csrfData.csrfToken
      }

      if (productImage) {
        // Multer reads multipart/form-data.
        const formData = new FormData()

        formData.append('title', title)
        formData.append('description', description)
        formData.append('price', String(price))
        formData.append('category_id', String(categoryId))
        formData.append('condition', productForm.condition)
        formData.append('image', productImage)

        requestBody = formData

        // Do not manually set Content-Type here.
        // The browser adds the multipart boundary.
      } else {
        // Existing JSON product creation still works.
        headers['Content-Type'] = 'application/json'

        requestBody = JSON.stringify({
          title,
          description,
          price,
          category_id: categoryId,
          condition: productForm.condition
        })
      }

      // Never submit seller_id from the browser.
      // The backend identifies the seller from the session.
      const response = await fetch('/api/products', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: requestBody
      })

      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({}))

        if (response.status === 401) {
          throw new Error(
            'Your session expired. Please log in again.'
          )
        }

        if (response.status === 403) {
          throw new Error(
            'Security verification failed. Please refresh and try again.'
          )
        }

        if (response.status === 413) {
          throw new Error(
            'The upload is too large.'
          )
        }

        if (response.status === 400) {
          throw new Error(
            errorData.error ||
            'Product details or image were rejected.'
          )
        }

        throw new Error('Unable to add the product.')
      }

      resetProductForm()

      setProductSuccess(
        'Product added successfully! Your listing is now available in the marketplace.'
      )

      await loadProducts()
    } catch (error) {
      setProductFormError(
        error.message ||
        'Unable to add the product.'
      )
    } finally {
      setProductSaving(false)
    }
  }

  // ============================================
  // SEARCH AND CATEGORY FILTERS
  // ============================================

  const filteredProducts = products.filter(product => {
    const title = String(
      product.title || ''
    ).toLowerCase()

    const description = String(
      product.description || ''
    ).toLowerCase()

    const query = search.trim().toLowerCase()

    const matchesSearch =
      title.includes(query) ||
      description.includes(query)

    const productCategory =
      categoryNames[product.category_id] ||
      'Other'

    const matchesCategory =
      category === 'All' ||
      productCategory === category

    return matchesSearch && matchesCategory
  })

  // ============================================
  // WALLET PURCHASE
  // ============================================

  // The server has already marked the item as sold,
  // so remove it from the list without a reload.
  function handlePurchased(productId, message) {
    setProducts(previous => previous.filter(
      product => String(product.id) !== String(productId)
    ))
    setFeedbackProductId(null)
    setPurchaseNotice(message || 'Purchase complete.')
  }

  // ============================================
  // MARKETPLACE NAVIGATION
  // ============================================

  function openMarketplace() {
    setPage('home')

    window.setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({
        behavior: 'smooth'
      })
    }, 0)
  }

  // ============================================
  // CHECKING SESSION
  // ============================================

  if (checkingSession) {
    return (
      <main className="register-page">
        <p>Checking your session...</p>
      </main>
    )
  }

  // ============================================
  // MAIN WEBSITE
  // ============================================

  return (
    <div className="app">

      {/* Navigation */}
      <header className="navbar">
        <h2>🎓 StudentMarket</h2>

        <nav>
          <button
            type="button"
            className="nav-link"
            onClick={() => setPage('home')}
          >
            Home
          </button>

          <button
            type="button"
            className="nav-link"
            onClick={openMarketplace}
          >
            Marketplace
          </button>

          {user ? (
            <>
              <button
                type="button"
                className="nav-link"
                onClick={() => {
                  setProductFormError('')
                  setProductSuccess('')
                  setPage('add-product')
                }}
              >
                + Add Product
              </button>

              <button
                type="button"
                className="nav-link"
                onClick={openMyProfile}
              >
                My Profile
              </button>

              <button
                type="button"
                className="nav-link"
                onClick={() => setPage('wallet')}
              >
                Wallet
              </button>

              <button
                type="button"
                className="nav-link"
                onClick={() => setPage('settings')}
              >
                Settings
              </button>

              <button
                type="button"
                className="nav-link"
                onClick={() => {
                  setChatPartnerId(null)
                  setPage('chat')
                }}
              >
                Messages
              </button>


              {user.role === 'admin' && (
                <button
                  type="button"
                  className="nav-link"
                  onClick={openAdminDashboard}
                >
                  Admin Dashboard
                </button>
              )}

              <span className="welcome-user">
                Welcome, {user.name}
              </span>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
              >
                {loggingOut ? 'Logging out...' : 'Logout'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthError('')
                  setPage('login')
                }}
              >
                Login
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthError('')
                  setPage('register')
                }}
              >
                Register
              </button>
            </>
          )}
        </nav>
      </header>

      {/* Authentication messages */}
      {authError && (
        <p className="register-error" role="alert">
          {authError}
        </p>
      )}
      {authNotice && (
        <p className="register-success" role="status">
          {authNotice}
        </p>
      )}

      {/* Registration */}
      {page === 'register' && !user && (
        <Register />
      )}

      {/* Login */}
      {page === 'login' && !user && (
        <Login onLogin={handleLogin} />
      )}

      {/* Profile */}
      {page === 'profile' && user && (
        <Profile
          profileId={selectedProfileId}
          onBack={openMarketplace}
        />
      )}

      {/* Account Settings */}
      {page === 'settings' && user && (
        <Settings
          onBack={openMarketplace}
          onAccountDeleted={handleAccountDeleted}
        />
      )}

      {/* Wallet */}
      {page === 'wallet' && user && (
        <Wallet onBack={openMarketplace} />
      )}

      {/* Admin Dashboard */}
      {page === 'admin' && user?.role === 'admin' && (
        <Admin onBack={openMarketplace} />
      )}

      {/* Chat */}
      {page === 'chat' && user && (
        <Chat
          user={user}
          partnerId={chatPartnerId}
          listingId={chatListingId}
          onBack={openMarketplace}
        />
      )}


      {/* ======================================
          ADD PRODUCT PAGE
          ====================================== */}

      {page === 'add-product' && user && (
        <main className="add-product-page">
          <section className="add-product-panel">

            <h1>Add a Product</h1>

            <p>
              List an item for other students to discover.
            </p>

            {productFormError && (
              <p className="register-error" role="alert">
                {productFormError}
              </p>
            )}

            {productSuccess && (
              <p className="product-success" role="status">
                {productSuccess}
              </p>
            )}

            <form
              className="add-product-form"
              onSubmit={handleAddProduct}
            >

              <label htmlFor="product-title">
                Product Title
              </label>

              <input
                id="product-title"
                name="title"
                type="text"
                placeholder="e.g. Software Engineering Textbook"
                value={productForm.title}
                onChange={handleProductChange}
                minLength={3}
                maxLength={150}
                required
              />

              <label htmlFor="product-category">
                Category
              </label>

              <select
                id="product-category"
                name="category_id"
                value={productForm.category_id}
                onChange={handleProductChange}
                required
              >
                {Object.entries(categoryNames).map(
                  ([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  )
                )}
              </select>

              <label htmlFor="product-condition">
                Condition
              </label>

              <select
                id="product-condition"
                name="condition"
                value={productForm.condition}
                onChange={handleProductChange}
                required
              >
                <option value="New">New</option>
                <option value="Like new">Like new</option>
                <option value="Good">Good</option>
                <option value="Used">Used</option>
              </select>

              <label htmlFor="product-price">
                Price (£)
              </label>

              <input
                id="product-price"
                name="price"
                type="number"
                min="0.01"
                max="99999999.99"
                step="0.01"
                placeholder="15.00"
                value={productForm.price}
                onChange={handleProductChange}
                required
              />

              <label htmlFor="product-description">
                Description
              </label>

              <textarea
                id="product-description"
                name="description"
                placeholder="Describe your product..."
                value={productForm.description}
                onChange={handleProductChange}
                maxLength={2000}
                rows={5}
                required
              />

              {/* PRODUCT PHOTO UPLOAD */}

              <label htmlFor="product-image">
                Product Photo (Optional)
              </label>

              <input
                key={imageInputKey}
                id="product-image"
                name="image"
                type="file"
                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                onChange={handleImageChange}
                disabled={productSaving}
              />

              <p>
                Choose a JPG or PNG image, maximum 2 MB.
              </p>

              {productImage && (
                <div>
                  <p>
                    <strong>Selected photo:</strong>{' '}
                    {productImage.name}
                  </p>

                  <button
                    type="button"
                    className="nav-link"
                    onClick={removeProductImage}
                    disabled={productSaving}
                  >
                    Remove Photo
                  </button>
                </div>
              )}

              <div className="add-product-actions">
                <button
                  type="submit"
                  disabled={productSaving}
                >
                  {productSaving
                    ? 'Adding Product...'
                    : 'Add Product'}
                </button>

                <button
                  type="button"
                  className="nav-link"
                  onClick={openMarketplace}
                  disabled={productSaving}
                >
                  Back to Marketplace
                </button>
              </div>

            </form>
          </section>
        </main>
      )}

      {/* ======================================
          HOMEPAGE
          ====================================== */}

      {page === 'home' && (
        <main>

          <section className="hero" id="home">
            <span>YOUR CAMPUS MARKETPLACE</span>

            <h1>Buy. Sell. Save.</h1>

            <p>
              Discover affordable essentials
              from fellow students.
            </p>

            <input
              type="search"
              className="search-bar"
              placeholder="Search for products..."
              aria-label="Search products"
              maxLength={100}
              value={search}
              onChange={event =>
                setSearch(event.target.value)
              }
            />
          </section>

          {/* Categories */}
          <section className="categories">
            <h2>Browse Categories</h2>

            <div className="category-list">
              {categories.map(item => (
                <button
                  key={item}
                  type="button"
                  className={
                    category === item ? 'active' : ''
                  }
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          {/* Marketplace Listings */}
          <section className="products" id="products">
            <h2>Latest Listings</h2>

            {purchaseNotice && (
              <p className="purchase-notice" role="status">
                {purchaseNotice}{' '}
                <button
                  type="button"
                  className="buy-link"
                  onClick={() => {
                    setPurchaseNotice('')
                    setPage('wallet')
                  }}
                >
                  View wallet
                </button>
              </p>
            )}

            {productsLoading && (
              <p>Loading products...</p>
            )}

            {productsError && (
              <p className="register-error" role="alert">
                {productsError}
              </p>
            )}

            {!productsLoading && !productsError && (
              <>
                <div className="product-grid">
                  {filteredProducts.map(product => {
                    const productCategory =
                      categoryNames[product.category_id] ||
                      'Other'

                    const productIcon =
                      categoryIcons[productCategory] ||
                      '📦'

                    const numericPrice =
                      Number(product.price)

                    return (
                      <article
                        className="product-card"
                        key={product.id}
                      >

                        {/* Uploaded image or placeholder */}
                        <div className="product-image">
                          {product.image_filename ? (
                            <img
                              src={`/api/product-images/${product.id}`}
                              alt={product.title}
                              loading="lazy"
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                display: 'block'
                              }}
                            />
                          ) : (
                            <span aria-hidden="true">
                              {productIcon}
                            </span>
                          )}
                        </div>

                        <div className="product-info">
                          <span className="product-category">
                            {productCategory}
                          </span>

                          <h3>{product.title}</h3>

                          <p className="price">
                            £{
                              Number.isFinite(numericPrice)
                                ? numericPrice.toFixed(2)
                                : '0.00'
                            }
                          </p>

                          <p>{product.condition}</p>

                          <p className="product-description">
                            {product.description}
                          </p>

                          <p className="product-rating">
                            {Number(product.review_count) > 0
                              ? `★ ${Number(product.average_rating).toFixed(1)} · ${product.review_count} review${Number(product.review_count) === 1 ? '' : 's'}`
                              : 'No reviews yet'}
                          </p>

                          <button
                            type="button"
                            className="feedback-toggle"
                            aria-expanded={
                              String(feedbackProductId) === String(product.id)
                            }
                            onClick={() => setFeedbackProductId(
                              String(feedbackProductId) === String(product.id)
                                ? null
                                : product.id
                            )}
                          >
                            {String(feedbackProductId) === String(product.id)
                              ? 'Hide reviews & comments'
                              : 'Reviews & comments'}
                          </button>

                          {String(feedbackProductId) === String(product.id) && (
                            <ProductFeedback
                              key={product.id}
                              productId={product.id}
                              sellerId={product.seller_id}
                              user={user}
                              onLogin={() => {
                                setAuthError('Please log in to post feedback.')
                                setPage('login')
                              }}
                              onSummaryChange={updateProductReviewSummary}
                            />
                          )}

                          {product.seller_id != null && (
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() =>
                                openSellerProfile(
                                  product.seller_id
                                )
                              }
                            >
                              View Seller Profile
                            </button>
                          )}

                          {user && product.seller_id !== user.id && (
                            <BuyWithWallet
                              product={product}
                              onPurchased={handlePurchased}
                              onOpenWallet={() => setPage('wallet')}
                            />
                          )}

                          {user && product.seller_id !== user.id && (
                            <button
                             type="button"
                             className="btn-primary"
                             onClick={() => {
                              setChatPartnerId(product.seller_id)
                              setChatListingId(product.id)
                              setPage('chat')
                            }}
                            >
                             Message Seller
                            </button>
                          )}

                          <button
                            type="button"
                            className="btn-muted"
                            disabled
                          >
                            View Details
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>

                {filteredProducts.length === 0 && (
                  <p>No matching products found.</p>
                )}
              </>
            )}
          </section>
        </main>
      )}

      {/* Footer */}
      <footer>
        <p>© 2026 StudentMarket</p>
        <p>Secure Software Development | CMP-X306</p>
      </footer>

    </div>
  )
}

export default App