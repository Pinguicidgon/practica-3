import { Router } from "express";
import { getDb } from "../mongo";
import { Product } from "../types";
import { verifyToken, AuthRequest } from "../middleware/verifyToken";

const router = Router();

const productsCollection = () => getDb().collection<Product>("products");

// GET /api/products  (público)
router.get("/", async (_req, res) => {
  try {
    const products = await productsCollection().find().toArray();
    return res.status(200).json(products);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// POST /api/products  (autenticado)
router.post("/", verifyToken, async (req: AuthRequest, res) => {
  try {
    const { name, description, price, stock } = req.body as {
      name?: string;
      description?: string;
      price?: number;
      stock?: number;
    };

    if (!name || price === undefined || stock === undefined) {
      return res.status(400).json({
        message: "name, price y stock son requeridos",
      });
    }

    if (typeof name !== "string") {
      return res.status(400).json({ message: "name debe ser string" });
    }

    if (typeof price !== "number" || price <= 0) {
      return res
        .status(400)
        .json({ message: "price debe ser un número mayor que 0" });
    }

    if (
      typeof stock !== "number" ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      return res.status(400).json({
        message: "stock debe ser un entero mayor o igual que 0",
      });
    }

    const newProduct: Product = {
      name,
      description,
      price,
      stock,
      createdAt: new Date(),
    };

    const result = await productsCollection().insertOne(newProduct);

    return res
      .status(201)
      .json({ ...newProduct, _id: result.insertedId });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
