
import { useEffect, useState } from 'react'
import Register from './pages/Register'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Admin from './pages/Admin'
import './App.css'
import './AddProduct.css'

// ============================================
// PRODUCT CATEGORIES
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

// Values must match the backend validator.
const initialProductForm = {
  title: '',
  description: '',
  price: '',
  category_id: '1',
  condition: 'Good'
}

function App() {
  // ==========================================
  // NAVIGATION
  // ==========================================

  const [page, setPage] = useState('home')
  const [selectedProfileId, setSelectedProfileId] =
    useState(null)

  // ==========================================
  // SEARCH AND FILTERS
  // ==========================================

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')

  // ==========================================
  // PRODUCTS
  // ==========================================

  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] =
    useState(true)
  const [productsError, setProductsError] = useState('')

  // ==========================================
  // AUTHENTICATION
  // ==========================================

  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] =
    useState(true)
  const [authError, setAuthError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  // ==========================================
  // ADD PRODUCT
  // ==========================================

  const [productForm, setProductForm] = useState({
    ...initialProductForm
  })

  const [productSaving, setProductSaving] =
    useState(false)

  const [productFormError, setProductFormError] =
    useState('')

  const [productSuccess, setProductSuccess] =
    useState('')

  // ==========================================
  // CHECK EXISTING LOGIN SESSION
  // ==========================================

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

  // ==========================================
  // LOAD MARKETPLACE PRODUCTS
  // ==========================================

  async function loadProducts() {
    setProductsLoading(true)
    setProductsError('')

    try {
      const response = await fetch('/api/products', {
        credentials: 'same-origin'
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

  useEffect(() => {
    loadProducts()
  }, [])

  // ==========================================
  // SUCCESSFUL LOGIN
  // ==========================================

  function handleLogin(loggedInUser) {
    setUser(loggedInUser)
    setAuthError('')
    setSelectedProfileId(null)
    setPage('home')
  }

  // ==========================================
  // SECURE LOGOUT
  // ==========================================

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
      setProductForm({ ...initialProductForm })
      setProductFormError('')
      setProductSuccess('')
    } catch (error) {
      setAuthError(
        'Unable to log out. Please try again.'
      )
    } finally {
      setLoggingOut(false)
    }
  }

  // ==========================================
  // PROFILE NAVIGATION
  // ==========================================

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

  // ==========================================
  // ADMIN DASHBOARD NAVIGATION
  // ==========================================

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

  // ==========================================
  // ADD PRODUCT FORM CHANGES
  // ==========================================

  function handleProductChange(event) {
    const { name, value } = event.target

    setProductForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  // ==========================================
  // CREATE PRODUCT
  // ==========================================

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
      price < 0 ||
      price > 99999999.99
    ) {
      setProductFormError(
        'Enter a valid price between £0 and £99,999,999.99.'
      )
      return
    }

    if (!categoryNames[categoryId]) {
      setProductFormError(
        'Select a valid category.'
      )
      return
    }

    const allowedConditions = [
      'New',
      'Like new',
      'Good',
      'Used'
    ]

    if (
      !allowedConditions.includes(
        productForm.condition
      )
    ) {
      setProductFormError(
        'Select a valid condition.'
      )
      return
    }

    setProductSaving(true)

    try {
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
        throw new Error(
          'Security token is missing.'
        )
      }

      const newProduct = {
        title,
        description,
        price,
        category_id: categoryId,
        condition: productForm.condition
      }

      const response = await fetch('/api/products', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfData.csrfToken
        },
        body: JSON.stringify(newProduct)
      })

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            'Your session has expired. Please log in again.'
          )
        }

        if (response.status === 403) {
          throw new Error(
            'Security verification failed. Please refresh and try again.'
          )
        }

        if (response.status === 400) {
          throw new Error(
            'Product details were rejected. Please check your entries.'
          )
        }

        throw new Error(
          'Unable to add the product.'
        )
      }

      setProductSuccess(
        'Product added successfully! You can now view it in the marketplace.'
      )

      setProductForm({
        ...initialProductForm
      })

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

  // ==========================================
  // FILTER PRODUCTS
  // ==========================================

  const filteredProducts = products.filter(product => {
    const title = String(
      product.title || ''
    ).toLowerCase()

    const description = String(
      product.description || ''
    ).toLowerCase()

    const query = search.toLowerCase()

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

  // ==========================================
  // OPEN MARKETPLACE
  // ==========================================

  function openMarketplace() {
    setPage('home')

    window.setTimeout(() => {
      document
        .getElementById('products')
        ?.scrollIntoView({
          behavior: 'smooth'
        })
    }, 0)
  }

  // ==========================================
  // CHECKING SESSION SCREEN
  // ==========================================

  if (checkingSession) {
    return (
      <main className="register-page">
        <p>Checking your session...</p>
      </main>
    )
  }

  // ==========================================
  // MAIN WEBSITE
  // ==========================================

  return (
    <div className="app">

      {/* NAVIGATION BAR */}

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

              {/* Admin-only navigation button */}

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
                {loggingOut
                  ? 'Logging out...'
                  : 'Logout'}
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

      {/* AUTHENTICATION ERROR */}

      {authError && (
        <p
          className="register-error"
          role="alert"
        >
          {authError}
        </p>
      )}

      {/* REGISTER PAGE */}

      {page === 'register' && !user && (
        <Register />
      )}

      {/* LOGIN PAGE */}

      {page === 'login' && !user && (
        <Login onLogin={handleLogin} />
      )}

      {/* PROFILE PAGE */}

      {page === 'profile' && user && (
        <Profile
          profileId={selectedProfileId}
          onBack={openMarketplace}
        />
      )}

      {/* ADMIN DASHBOARD */}

      {page === 'admin' &&
        user?.role === 'admin' && (
          <Admin onBack={openMarketplace} />
        )}

      {/* ADD PRODUCT PAGE */}

      {page === 'add-product' && user && (
        <main className="add-product-page">
          <section className="add-product-panel">

            <h1>Add a Product</h1>

            <p>
              List an item for other students to discover.
            </p>

            {productFormError && (
              <p
                className="register-error"
                role="alert"
              >
                {productFormError}
              </p>
            )}

            {productSuccess && (
              <p
                className="product-success"
                role="status"
              >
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
                    <option
                      key={id}
                      value={id}
                    >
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
                <option value="New">
                  New
                </option>

                <option value="Like new">
                  Like new
                </option>

                <option value="Good">
                  Good
                </option>

                <option value="Used">
                  Used
                </option>
              </select>

              <label htmlFor="product-price">
                Price (£)
              </label>

              <input
                id="product-price"
                name="price"
                type="number"
                min="0"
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

      {/* HOMEPAGE */}

      {page === 'home' && (
        <main>

          {/* HERO SECTION */}

          <section
            className="hero"
            id="home"
          >
            <span>
              YOUR CAMPUS MARKETPLACE
            </span>

            <h1>
              Buy. Sell. Save.
            </h1>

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

          {/* CATEGORIES */}

          <section className="categories">
            <h2>
              Browse Categories
            </h2>

            <div className="category-list">
              {categories.map(item => (
                <button
                  key={item}
                  type="button"
                  className={
                    category === item
                      ? 'active'
                      : ''
                  }
                  aria-pressed={
                    category === item
                  }
                  onClick={() =>
                    setCategory(item)
                  }
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          {/* PRODUCT LISTINGS */}

          <section
            className="products"
            id="products"
          >
            <h2>
              Latest Listings
            </h2>

            {productsLoading && (
              <p>
                Loading products...
              </p>
            )}

            {productsError && (
              <p
                className="register-error"
                role="alert"
              >
                {productsError}
              </p>
            )}

            {!productsLoading &&
              !productsError && (
                <>
                  <div className="product-grid">

                    {filteredProducts.map(product => {
                      const productCategory =
                        categoryNames[
                          product.category_id
                        ] || 'Other'

                      const productIcon =
                        categoryIcons[
                          productCategory
                        ] || '📦'

                      const numericPrice =
                        Number(product.price)

                      return (
                        <article
                          className="product-card"
                          key={product.id}
                        >
                          <div
                            className="product-image"
                            aria-hidden="true"
                          >
                            {productIcon}
                          </div>

                          <div className="product-info">

                            <span className="product-category">
                              {productCategory}
                            </span>

                            <h3>
                              {product.title}
                            </h3>

                            <p className="price">
                              £{
                                Number.isFinite(numericPrice)
                                  ? numericPrice.toFixed(2)
                                  : '0.00'
                              }
                            </p>

                            <p>
                              {product.condition}
                            </p>

                            <p className="product-description">
                              {product.description}
                            </p>

                            {/* SELLER PROFILE */}

                            {product.seller_id != null && (
                              <button
                                type="button"
                                className="nav-link"
                                onClick={() =>
                                  openSellerProfile(
                                    product.seller_id
                                  )
                                }
                              >
                                View Seller Profile
                              </button>
                            )}

                            {/* PRODUCT DETAILS */}

                            <button
                              type="button"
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
                    <p>
                      No matching products found.
                    </p>
                  )}
                </>
              )}
          </section>

        </main>
      )}

      {/* FOOTER */}

      <footer>
        <p>
          © 2026 StudentMarket
        </p>

        <p>
          Secure Software Development | CMP-X306
        </p>
      </footer>

    </div>
  )
}

export default App
