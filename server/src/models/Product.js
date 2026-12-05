import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    product_code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    power_rating: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    stock_status: {
      type: String,
      enum: ['In Stock', 'Pre-Order', 'Built to Order'],
      default: 'In Stock',
      required: true,
    },
    description: {
      type: String,
      trim: true,
    },
    specs: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    image: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
    collection: 'products',
  }
);

export const Product = mongoose.model('Product', productSchema);
export default Product;
