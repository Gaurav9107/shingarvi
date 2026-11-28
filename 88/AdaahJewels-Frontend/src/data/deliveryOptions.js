export const DELIVERY_OPTIONS = [
  { id: 'standard', name: 'Standard Shipping', price: 50, estimatedDays: '3-5 business days' },
  { id: 'express', name: 'Express Shipping', price: 80, estimatedDays: '1-2 business days' },
];

export const FREE_SHIPPING_THRESHOLD = 999;

export const getDeliveryPrice = (deliveryMethod, subtotal) => {
  const option = DELIVERY_OPTIONS.find(item => item.id === deliveryMethod) || DELIVERY_OPTIONS[0];
  return subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : option.price;
};
