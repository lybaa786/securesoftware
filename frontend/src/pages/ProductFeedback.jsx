import { useCallback, useEffect, useState } from 'react'
import './ProductFeedback.css'

async function getCsrfToken() {
  const response = await fetch('/api/auth/csrf', {
    credentials: 'same-origin'
  })
  const data = await response.json()

  if (!response.ok || !data.csrfToken) {
    throw new Error(data.error || 'Unable to verify this request.')
  }

  return data.csrfToken
}

function ProductFeedback({
  productId,
  sellerId,
  user,
  onLogin,
  onSummaryChange
}) {
  const [reviews, setReviews] = useState([])
  const [comments, setComments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviewRating, setReviewRating] = useState('5')
  const [reviewBody, setReviewBody] = useState('')
  const [commentBody, setCommentBody] = useState('')
  const [editingReview, setEditingReview] = useState(null)
  const [editingComment, setEditingComment] = useState(null)
  const [saving, setSaving] = useState(false)

  const baseUrl = `/api/products/${productId}/feedback`

  const fetchFeedback = useCallback(async () => {
    const response = await fetch(baseUrl, {
      credentials: 'same-origin',
      cache: 'no-store'
    })
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Unable to load feedback.')
    }

    return data
  }, [baseUrl])

  const applyFeedback = useCallback(data => {
    setReviews(data.reviews)
    setComments(data.comments)
    setError('')
    onSummaryChange(productId, data.summary)
  }, [onSummaryChange, productId])

  const loadFeedback = useCallback(async () => {
    try {
      applyFeedback(await fetchFeedback())
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setLoading(false)
    }
  }, [applyFeedback, fetchFeedback])

  useEffect(() => {
    let active = true

    fetchFeedback()
      .then(data => {
        if (active) {
          applyFeedback(data)
        }
      })
      .catch(loadError => {
        if (active) {
          setError(loadError.message)
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [applyFeedback, fetchFeedback])

  async function sendMutation(path, method, body) {
    const csrfToken = await getCsrfToken()
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Unable to save feedback.')
    }

    await loadFeedback()
  }

  async function handleSubmitReview(event) {
    event.preventDefault()
    setError('')
    setSaving(true)

    try {
      const path = editingReview
        ? `/reviews/${editingReview.id}`
        : '/reviews'
      await sendMutation(path, editingReview ? 'PUT' : 'POST', {
        rating: Number(reviewRating),
        body: reviewBody
      })
      setReviewRating('5')
      setReviewBody('')
      setEditingReview(null)
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleSubmitComment(event) {
    event.preventDefault()
    setError('')
    setSaving(true)

    try {
      const path = editingComment
        ? `/comments/${editingComment.id}`
        : '/comments'
      await sendMutation(path, editingComment ? 'PUT' : 'POST', {
        body: commentBody
      })
      setCommentBody('')
      setEditingComment(null)
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(type, postId) {
    if (!window.confirm(`Delete this ${type}?`)) {
      return
    }

    setError('')
    setSaving(true)

    try {
      await sendMutation(`/${type}s/${postId}`, 'DELETE')
    } catch (deleteError) {
      setError(deleteError.message)
    } finally {
      setSaving(false)
    }
  }

  function startReviewEdit(review) {
    setEditingReview(review)
    setReviewRating(String(review.rating))
    setReviewBody(review.body)
  }

  function startCommentEdit(comment) {
    setEditingComment(comment)
    setCommentBody(comment.body)
  }

  const ownsListing =
    user && String(sellerId) === String(user.id)
  const ownReview = reviews.find(
    review => String(review.user_id) === String(user?.id)
  )

  return (
    <section className="product-feedback" aria-label="Product reviews and comments">
      {loading && <p>Loading reviews and comments...</p>}

      {error && (
        <p className="feedback-error" role="alert">
          {error}
        </p>
      )}

      {!loading && (
        <>
          <section className="feedback-section">
            <h4>Reviews</h4>

            {reviews.length === 0 ? (
              <p>No reviews yet.</p>
            ) : (
              <ul className="feedback-list">
                {reviews.map(review => (
                  <li key={review.id} className="feedback-post">
                    <div className="feedback-post-heading">
                      <strong>{review.author_name}</strong>
                      <span
                        className="feedback-stars"
                        aria-label={`${review.rating} out of 5 stars`}
                      >
                        {'★'.repeat(review.rating)}
                        {'☆'.repeat(5 - review.rating)}
                      </span>
                      <time dateTime={review.created_at}>
                        {new Date(review.created_at).toLocaleDateString()}
                        {review.updated_at !== review.created_at
                          ? ' (edited)'
                          : ''}
                      </time>
                    </div>
                    <p>{review.body}</p>
                    {String(review.user_id) === String(user?.id) && (
                      <div className="feedback-post-actions">
                        <button
                          type="button"
                          className="feedback-action"
                          onClick={() => startReviewEdit(review)}
                          disabled={saving}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="feedback-action feedback-delete-action"
                          onClick={() => handleDelete('review', review.id)}
                          disabled={saving}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {user ? (
              ownsListing ? (
                <p>Listing owners cannot review their own products.</p>
              ) : ownReview && !editingReview ? (
                <p>
                  You have already reviewed this product. Use Edit on your
                  review to update it.
                </p>
              ) : (
                <form className="feedback-form" onSubmit={handleSubmitReview}>
                  <h5>{editingReview ? 'Edit your review' : 'Write a review'}</h5>
                  <label htmlFor={`review-rating-${productId}`}>Rating</label>
                  <select
                    id={`review-rating-${productId}`}
                    value={reviewRating}
                    onChange={event => setReviewRating(event.target.value)}
                  >
                    <option value="5">5 stars</option>
                    <option value="4">4 stars</option>
                    <option value="3">3 stars</option>
                    <option value="2">2 stars</option>
                    <option value="1">1 star</option>
                  </select>
                  <label htmlFor={`review-body-${productId}`}>Your review</label>
                  <textarea
                    id={`review-body-${productId}`}
                    value={reviewBody}
                    onChange={event => setReviewBody(event.target.value)}
                    maxLength={2000}
                    rows={3}
                    required
                  />
                  <div className="feedback-form-actions">
                    <button type="submit" disabled={saving}>
                      {saving
                        ? 'Saving...'
                        : editingReview
                          ? 'Save review'
                          : 'Post review'}
                    </button>
                    {editingReview && (
                      <button
                        type="button"
                        className="feedback-cancel"
                        onClick={() => {
                          setEditingReview(null)
                          setReviewRating('5')
                          setReviewBody('')
                        }}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )
            ) : (
              <button type="button" className="feedback-login" onClick={onLogin}>
                Log in to write a review
              </button>
            )}
          </section>

          <section className="feedback-section">
            <h4>Comments</h4>

            {comments.length === 0 ? (
              <p>No comments yet.</p>
            ) : (
              <ul className="feedback-list">
                {comments.map(comment => (
                  <li key={comment.id} className="feedback-post">
                    <div className="feedback-post-heading">
                      <strong>{comment.author_name}</strong>
                      <time dateTime={comment.created_at}>
                        {new Date(comment.created_at).toLocaleDateString()}
                        {comment.updated_at !== comment.created_at
                          ? ' (edited)'
                          : ''}
                      </time>
                    </div>
                    <p>{comment.body}</p>
                    {String(comment.user_id) === String(user?.id) && (
                      <div className="feedback-post-actions">
                        <button
                          type="button"
                          className="feedback-action"
                          onClick={() => startCommentEdit(comment)}
                          disabled={saving}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="feedback-action feedback-delete-action"
                          onClick={() => handleDelete('comment', comment.id)}
                          disabled={saving}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {user ? (
              ownsListing ? (
                <p>Listing owners cannot comment on their own products.</p>
              ) : (
                <form className="feedback-form" onSubmit={handleSubmitComment}>
                  <h5>{editingComment ? 'Edit your comment' : 'Add a comment'}</h5>
                  <label htmlFor={`comment-body-${productId}`}>Your comment</label>
                  <textarea
                    id={`comment-body-${productId}`}
                    value={commentBody}
                    onChange={event => setCommentBody(event.target.value)}
                    maxLength={2000}
                    rows={3}
                    required
                  />
                  <div className="feedback-form-actions">
                    <button type="submit" disabled={saving}>
                      {saving
                        ? 'Saving...'
                        : editingComment
                          ? 'Save comment'
                          : 'Post comment'}
                    </button>
                    {editingComment && (
                      <button
                        type="button"
                        className="feedback-cancel"
                        onClick={() => {
                          setEditingComment(null)
                          setCommentBody('')
                        }}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )
            ) : (
              <button type="button" className="feedback-login" onClick={onLogin}>
                Log in to comment
              </button>
            )}
          </section>
        </>
      )}
    </section>
  )
}

export default ProductFeedback
