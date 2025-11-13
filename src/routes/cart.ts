import { Router } from "express";
import { getDb } from "../mongo";
import { Cart, CartItem, Product } from "../types";
import { verifyToken, AuthRequest } from "../middleware/verifyToken";
import { ObjectId } from "mongodb";

const router = Router();

const cartsCollection = () => getDb().collection<Cart>("carts");
const productsCollection = () => getDb().collection<Product>("products");

// PUT /api/cart/add
router.put("/add", verifyToken, async (req: AuthRequest, res) => {
  try {
    const { productId, quantity } = req.body as {
      productId?: string;
      quantity?: number;
    };

    if (!productId || quantity === undefined) {
      return res
        .status(400)
        .json({ message: "productId y quantity son requeridos" });
    }

    if (typeof productId !== "string") {
      return res
        .status(400)
        .json({ message: "productId debe ser string" });
    }

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      return res.status(400).json({
        message: "quantity debe ser un entero mayor que 0",
      });
    }

    if (!ObjectId.isValid(productId)) {
      return res
        .status(404)
        .json({ message: "Product not found" });
    }

    const productObjectId = new ObjectId(productId);
    const product = await productsCollection().findOne({
      _id: productObjectId,
    });

    if (!product) {
      return res
        .status(404)
        .json({ message: "Product not found" });
    }

    // Comprobar stock
    if (product.stock < quantity) {
      return res.status(400).json({
        message: "Insufficient stock",
      });
    }

    const userPayload = req.user as { id: string; email: string };
    const userId = new ObjectId(userPayload.id);

    const carts = cartsCollection();

    const existingCart = await carts.findOne({ userId });

    let updatedCart: Cart;

    if (!existingCart) {
      // Crear carrito nuevo
      updatedCart = {
        userId,
        items: [
          {
            productId: productObjectId,
            quantity,
          },
        ],
      };
      await carts.insertOne(updatedCart);
    } else {
      const items = [...existingCart.items];
      const index = items.findIndex((item) =>
        item.productId.equals(productObjectId)
      );

      if (index === -1) {
        items.push({ productId: productObjectId, quantity });
      } else {
        const newQuantity = items[index].quantity + quantity;
        if (newQuantity > product.stock) {
          return res.status(400).json({
            message: "Insufficient stock",
          });
        }
        items[index].quantity = newQuantity;
      }

      updatedCart = {
        ...existingCart,
        items,
      };

      await carts.updateOne(
        { _id: existingCart._id },
        { $set: { items } }
      );
    }

    return res.status(200).json(updatedCart);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// GET /api/cart
router.get("/", verifyToken, async (req: AuthRequest, res) => {
  try {
    const userPayload = req.user as { id: string; email: string };
    const userId = new ObjectId(userPayload.id);

    const cart = await cartsCollection().findOne({ userId });

    if (!cart) {
      return res.status(200).json({
        userId,
        items: [],
      });
    }

    return res.status(200).json(cart);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
