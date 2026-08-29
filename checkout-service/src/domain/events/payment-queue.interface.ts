export interface PaymentOrderMessage {
  orderId: string; // Unique identifier for the payment order
  userId: string; // Unique identifier for the user making the payment
  amount: number; // total a pagar
  items: Array<{
    productId: string; // Unique identifier for the product
    quantity: number; // Quantity of the product being purchased
    price: number; // Price of the product
  }>;
  paymentMethod: string;
  description?: string; // Description of the payment order
  createdAt?: Date;
  metadata?: {
    service: string; // Name of the service publishing the message
    version: string; // Version of the service
    timestamp: string; // Timestamp of when the message was published
  };
}
