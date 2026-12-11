
import { useCallback, useEffect, useState } from 'react'
import Register from './pages/Register'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Admin from './pages/Admin'
import Chat from './pages/Chat'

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
  const [selectedProfileId, setSelectedProfileId] = useState(null)
  const [selectedConversationId, setSelectedConversationId] = useState(null)

  // Search and filters
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')

  // Products
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')

  // Authentication
  const [user, setUser] = useState(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [authError, setAuthError] = useState('')
  const [loggingOut, setLoggingOut] = useState(false)

  // Add product
  const [productForm, setProductForm] = useState({
    ...initialProductForm
  })
  const [productImage, setProductImage] = useState(null)
  const [imageInputKey, setImageInputKey] = useState(0)
  const [productSaving, setProductSaving] = useState(false)
  const [productFormError, setProductFormError] = useState('')
  const [productSuccess, setProductSuccess] = useState('')

  // Chat
  const [startingChatId, setStartingChatId] = useState(null)
  const [chatError, setChatError] = useState('')

  // ============================================
  // LOAD PRODUCTS
  // ============================================

  const loadProducts = useCallback(async () => {
    try {
      setProductsError('')

      const response = await fetch('/api/products', {
        credentials: 'same-origin'
      })

      if (!response.ok) {
        throw new Error('Unable to load marketplace products.')
      }

      const data = await response.json()
      setProducts(Array.isArray(data.products) ? data.products : [])
    } catch (error) {
      setProductsError(error.message)
    } finally {
      setProductsLoading(false)
    }
  }, [])

  // ============================================
  // CHECK EXISTING LOGIN SESSION
  // ============================================

  useEffect(() => {
    let cancelled = false

    async function checkSession() {
      try {
        const response = await fetch('/api/auth/me', {
          credentials: 'same-origin'
        })

        if (!response.ok) {
          if (!cancelled) setUser(null)
          return
        }

        const data = await response.json()

        if (!cancelled) {
          setUser(data.user || null)
        }
      } catch {
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setCheckingSession(false)
      }
    }

    checkSession()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  // ============================================
  // LOGIN
  // ============================================

  async function handleLogin() {
    try {
      setAuthError('')

      const response = await fetch('/api/auth/me', {
        credentials: 'same-origin'
      })

      if (!response.ok) {
        throw new Error('Unable to verify your login.')
      }

      const data = await response.json()

      if (!data.user) {
        throw new Error('Login information is missing.')
      }

      setUser(data.user)
      setPage('home')
    } catch (error) {
      setAuthError(error.message)
    }
  }

  // ============================================
  // LOGOUT
  // ============================================

  async function handleLogout() {
    if (loggingOut) return

    setLoggingOut(true)
    setAuthError('')

    try {
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to prepare secure logout.')
      }

      const csrfData = await csrfResponse.json()

      if (!csrfData.csrfToken) {
        throw new Error('Security token is missing.')
      }

      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'X-CSRF-Token': csrfData.csrfToken
        }
      })

      if (!response.ok) {
        throw new Error('Unable to log out.')
      }

      setUser(null)
      setSelectedProfileId(null)
      setSelectedConversationId(null)
      setPage('home')
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setLoggingOut(false)
    }
  }

  // ============================================
  // NAVIGATION
  // ============================================

  function openMarketplace() {
    setPage('home')

    window.setTimeout(() => {
      document.getElementById('products')?.scrollIntoView({
        behavior: 'smooth'
      })
    }, 0)
  }

  function openMyProfile() {
    setSelectedProfileId(null)
    setPage('profile')
  }

  function openSellerProfile(sellerId) {
    if (!user) {
      setAuthError('Please log in to view seller profiles.')
      setPage('login')
      return
    }

    setSelectedProfileId(sellerId)
    setPage('profile')
  }

  function openAdminDashboard() {
    if (user?.role === 'admin') {
      setPage('admin')
    }
  }

  function openMessages() {
    setChatError('')
    setSelectedConversationId(null)
    setPage('chat')
  }

  // ============================================
  // START BUYER-SELLER CONVERSATION
  // ============================================

  async function handleMessageSeller(product) {
    if (!user) {
      setAuthError('Please log in to message a seller.')
      setPage('login')
      return
    }

    if (Number(product.seller_id) === Number(user.id)) {
      setChatError('You cannot message yourself about your own product.')
      return
    }

    if (startingChatId !== null) return

    setStartingChatId(product.id)
    setChatError('')

    try {
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to verify your login session.')
      }

      const csrfData = await csrfResponse.json()

      if (!csrfData.csrfToken) {
        throw new Error('Security token is missing.')
      }

      const response = await fetch('/api/chat/conversations', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfData.csrfToken
        },
        body: JSON.stringify({
          productId: product.id
        })
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to start conversation.'
        )
      }

      if (!data.conversationId) {
        throw new Error('Conversation ID is missing.')
      }

      setSelectedConversationId(data.conversationId)
      setPage('chat')
    } catch (error) {
      setChatError(error.message)
    } finally {
      setStartingChatId(null)
    }
  }

  // ============================================
  // ADD PRODUCT FORM
  // ============================================

  function handleProductChange(event) {
    const { name, value } = event.target

    setProductForm(previous => ({
      ...previous,
      [name]: value
    }))
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0] || null

    setProductFormError('')

    if (!file) {
      setProductImage(null)
      return
    }

    const allowedTypes = ['image/jpeg', 'image/png']

    if (!allowedTypes.includes(file.type)) {
      setProductFormError('Please select a JPG or PNG image.')
      setProductImage(null)
      setImageInputKey(previous => previous + 1)
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setProductFormError('Image must be 2 MB or smaller.')
      setProductImage(null)
      setImageInputKey(previous => previous + 1)
      return
    }

    setProductImage(file)
  }

  function removeProductImage() {
    setProductImage(null)
    setImageInputKey(previous => previous + 1)
  }

  function resetProductForm() {
    setProductForm({ ...initialProductForm })
    setProductImage(null)
    setImageInputKey(previous => previous + 1)
  }

  // ============================================
  // CREATE PRODUCT WITH OPTIONAL PHOTO
  // ============================================

  async function handleAddProduct(event) {
    event.preventDefault()

    if (!user || productSaving) return

    setProductFormError('')
    setProductSuccess('')

    const title = productForm.title.trim()
    const description = productForm.description.trim()
    const price = Number(productForm.price)
    const categoryId = Number(productForm.category_id)

    if (title.length < 3 || title.length > 150) {
      setProductFormError('Title must be between 3 and 150 characters.')
      return
    }

    if (!description || description.length > 2000) {
      setProductFormError('Enter a description of up to 2000 characters.')
      return
    }

    if (
      productForm.price === '' ||
      !Number.isFinite(price) ||
      price <= 0 ||
      price > 99999999.99
    ) {
      setProductFormError('Enter a price greater than £0.')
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
      const csrfResponse = await fetch('/api/auth/csrf', {
        credentials: 'same-origin'
      })

      if (!csrfResponse.ok) {
        throw new Error('Unable to prepare secure request.')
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
        const formData = new FormData()

        formData.append('title', title)
        formData.append('description', description)
        formData.append('price', String(price))
        formData.append('category_id', String(categoryId))
        formData.append('condition', productForm.condition)
        formData.append('image', productImage)

        requestBody = formData
      } else {
        headers['Content-Type'] = 'application/json'

        requestBody = JSON.stringify({
          title,
          description,
          price,
          category_id: categoryId,
          condition: productForm.condition
        })
      }

      const response = await fetch('/api/products', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: requestBody
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))

        if (response.status === 401) {
          throw new Error('Your session expired. Please log in again.')
        }

        if (response.status === 403) {
          throw new Error('Security verification failed.')
        }

        if (response.status === 413) {
          throw new Error('The upload is too large.')
        }

        throw new Error(
          errorData.error || 'Unable to add the product.'
        )
      }

      resetProductForm()

      setProductSuccess(
        'Product added successfully! Your listing is now available in the marketplace.'
      )

      await loadProducts()
    } catch (error) {
      setProductFormError(error.message)
    } finally {
      setProductSaving(false)
    }
  }

  // ============================================
  // SEARCH AND CATEGORY FILTERS
  // ============================================

  const filteredProducts = products.filter(product => {
    const title = String(product.title || '').toLowerCase()
    const description = String(product.description || '').toLowerCase()
    const query = search.trim().toLowerCase()

    const matchesSearch =
      title.includes(query) ||
      description.includes(query)

    const productCategory =
      categoryNames[product.category_id] || 'Other'

    const matchesCategory =
      category === 'All' ||
      productCategory === category

    return matchesSearch && matchesCategory
  })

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
                onClick={openMessages}
              >
                My Messages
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

      {authError && (
        <p className="register-error" role="alert">
          {authError}
        </p>
      )}

      {page === 'register' && !user && (
        <Register />
      )}

      {page === 'login' && !user && (
        <Login onLogin={handleLogin} />
      )}

      {page === 'profile' && user && (
        <Profile
          profileId={selectedProfileId}
          onBack={openMarketplace}
        />
      )}

      {page === 'admin' && user?.role === 'admin' && (
        <Admin onBack={openMarketplace} />
      )}

      {/* ======================================
          MY MESSAGES PAGE
          ====================================== */}

      {page === 'chat' && user && (
        <Chat
          currentUser={user}
          initialConversationId={selectedConversationId}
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
                {Object.entries(categoryNames).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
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
              onChange={event => setSearch(event.target.value)}
            />
          </section>

          <section className="categories">
            <h2>Browse Categories</h2>

            <div className="category-list">
              {categories.map(item => (
                <button
                  key={item}
                  type="button"
                  className={category === item ? 'active' : ''}
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="products" id="products">
            <h2>Latest Listings</h2>

            {chatError && (
              <p className="register-error" role="alert">
                {chatError}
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
                      categoryNames[product.category_id] || 'Other'

                    const productIcon =
                      categoryIcons[productCategory] || '📦'

                    const numericPrice = Number(product.price)

                    const isOwnProduct =
                      user &&
                      Number(user.id) === Number(product.seller_id)

                    return (
                      <article
                        className="product-card"
                        key={product.id}
                      >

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
                            £{Number.isFinite(numericPrice)
                              ? numericPrice.toFixed(2)
                              : '0.00'}
                          </p>

                          <p>{product.condition}</p>

                          <p className="product-description">
                            {product.description}
                          </p>

                          {product.seller_id != null && (
                            <button
                              type="button"
                              className="nav-link"
                              onClick={() =>
                                openSellerProfile(product.seller_id)
                              }
                            >
                              View Seller Profile
                            </button>
                          )}

                          {product.seller_id != null && !isOwnProduct && (
                            <button
                              type="button"
                              onClick={() => handleMessageSeller(product)}
                              disabled={startingChatId !== null}
                              style={{ marginTop: '10px' }}
                            >
                              {startingChatId === product.id
                                ? 'Opening Chat...'
                                : 'Message Seller'}
                            </button>
                          )}

                          {isOwnProduct && (
                            <p>You are the seller of this item.</p>
                          )}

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
                  <p>No matching products found.</p>
                )}
              </>
            )}
          </section>
        </main>
      )}

      <footer>
        <p>© 2026 StudentMarket</p>
        <p>Secure Software Development | CMP-X306</p>
      </footer>
    </div>
  )
}

export default App