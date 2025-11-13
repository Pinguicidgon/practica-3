import express, { NextFunction, Request, Response } from "express";
import dotenv from "dotenv";
import { connectMongoDB } from "./mongo";
import rutasAuth from "./routes/auth";
import rutasProducts from "./routes/products";
import rutasCart from "./routes/cart";

dotenv.config();

const app = express();

// Middleware para parsear JSON con manejo de error de JSON inválido
app.use(
  express.json({
    strict: true,
  })
);

// Si el body NO es JSON válido → 400 Invalid JSON body
app.use(
  (
    err: any,
    _req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (err instanceof SyntaxError && "body" in err) {
      return res.status(400).json({ message: "Invalid JSON body" });
    }
    next(err);
  }
);

app.use("/api/auth", rutasAuth);
app.use("/api/products", rutasProducts);
app.use("/api/cart", rutasCart);
app.use((_req, res) => {
  res.status(404).json({ message: "Not found" });
});

const PORT = process.env.PORT || 3000;

connectMongoDB().then(() => {
  app.listen(PORT, () => {
    console.log(`El API ha comenzado en puerto ${PORT}`);
  });
});
