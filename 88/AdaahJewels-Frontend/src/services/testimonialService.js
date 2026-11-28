import api from '../api/apiClient';

const normalizeTestimonial = (testimonial) => ({
  id: testimonial.id || testimonial._id || testimonial.TestimonialId || testimonial.testimonialId,
  name: testimonial.customerName || testimonial.customer_name || testimonial.name || '',
  quote: testimonial.reviewText || testimonial.review_text || testimonial.quote || '',
  rating: Number(testimonial.rating ?? testimonial.Rating ?? 5),
});

export const getTestimonials = async () => {
  const { data } = await api.get('/testimonials');
  return Array.isArray(data) ? data.map(normalizeTestimonial) : [];
};

export default { getTestimonials };
