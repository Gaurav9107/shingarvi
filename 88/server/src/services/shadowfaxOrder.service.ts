import { Order } from '../models/Order';
import { createForwardOrder } from './shadowfax.service';

export async function bookShadowfaxOrder(orderId: string): Promise<string> {
  const order = await Order.findById(orderId);
  if (!order) throw new Error('Order not found');
  if (!order.paymentId || order.status === 'pending') throw new Error('Only paid orders can be sent to Shadowfax');
  if (order.shadowfaxAwbNumber) return order.shadowfaxAwbNumber;

  const pickupName = process.env.SHADOWFAX_PICKUP_NAME || 'SHINGARVI';
  const pickupContact = (process.env.SHADOWFAX_PICKUP_CONTACT || '').replace(/\D/g, '');
  const pickupAddress = process.env.SHADOWFAX_PICKUP_ADDRESS || '';
  const pickupCity = process.env.SHADOWFAX_PICKUP_CITY || '';
  const pickupState = process.env.SHADOWFAX_PICKUP_STATE || '';
  const pickupPincode = process.env.SHADOWFAX_PICKUP_PINCODE || process.env.SHADOWFAX_ORIGIN_PINCODE || '';

  if (!pickupContact || !pickupAddress || !pickupCity || !/^\d{6}$/.test(pickupPincode)) {
    throw new Error('Shadowfax pickup details are incomplete; configure SHADOWFAX_PICKUP_* in server/.env');
  }

  const productValue = order.items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
  const ewayBill = process.env.SHADOWFAX_EWAY_BILL || '';
  const sellerGstin = process.env.SHADOWFAX_SELLER_GSTIN || '';
  if (productValue >= 50000 && (!ewayBill || !sellerGstin)) {
    throw new Error('Shadowfax requires SHADOWFAX_EWAY_BILL and SHADOWFAX_SELLER_GSTIN for product values of ₹50,000 or more');
  }

  const pickup = {
    pickup_type: 'seller',
    name: pickupName,
    contact: pickupContact,
    address_line_1: pickupAddress,
    city: pickupCity,
    pincode: Number(pickupPincode),
  };

  try {
    const response: any = await createForwardOrder({
      customer_details: {
        name: order.shippingAddress.name,
        contact: String(order.shippingAddress.phone || '').replace(/\D/g, ''),
        address_line_1: order.shippingAddress.address,
        city: order.shippingAddress.city,
        state: order.shippingAddress.state,
        pincode: Number(order.shippingAddress.pincode),
      },
      order_details: {
        client_order_id: orderId,
        product_value: productValue,
        total_amount: productValue,
        payment_mode: 'prepaid',
        cod_amount: 0,
        order_service: 'Regular',
        ...(ewayBill ? { eway_bill: ewayBill } : {}),
      },
      pickup_details: pickup,
      return_details: {
        return_type: 'seller',
        name: pickup.name,
        contact: pickup.contact,
        address_line_1: pickup.address_line_1,
        city: pickup.city,
        pincode: pickup.pincode,
      },
      product_details: order.items.map(item => ({
        sku_name: item.productName || 'Jewellery item',
        sku_id: item.productId.toString(),
        price: Number(item.price),
        brand: 'SHINGARVI',
        ...(sellerGstin ? {
          seller_details: {
            seller_name: pickup.name,
            seller_address: pickup.address_line_1,
            seller_state: pickupState,
            gstin_number: sellerGstin,
          },
        } : {}),
        additional_details: { quantity: Number(item.quantity) },
      })),
    });

    if (response?.message !== 'Success' || !response?.data?.awb_number) {
      throw new Error(response?.errors ? JSON.stringify(response.errors) : response?.message || 'Shadowfax did not return an AWB');
    }

    const awb = String(response.data.awb_number);
    await Order.findByIdAndUpdate(orderId, {
      shadowfaxAwbNumber: awb,
      shadowfaxClientOrderId: orderId,
      shadowfaxStatus: String(response.data.status || 'new'),
      shadowfaxStatusId: String(response.data.status || 'new'),
      shadowfaxRemarks: null,
      shadowfaxEventAt: new Date(),
    });
    return awb;
  } catch (error: any) {
    const message = String(error?.message || 'Shadowfax booking failed').slice(0, 500);
    await Order.findByIdAndUpdate(orderId, {
      shadowfaxClientOrderId: orderId,
      shadowfaxStatus: 'booking_failed',
      shadowfaxRemarks: message,
      shadowfaxEventAt: new Date(),
    });
    throw new Error(message);
  }
}
