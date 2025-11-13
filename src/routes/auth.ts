import { Router } from "express";
import { getDb } from "../mongo";
import { ObjectId } from "mongodb";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { User } from "../types";

dotenv.config();

const router = Router();
const SECRET = process.env.SECRET as string;

const usersCollection = () => getDb().collection<User>("users");

type JwtPayload = {
  id: string;
  email: string;
};

const isValidEmail = (email: string): boolean => {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

// POST /api/auth/register
router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body as {
      username?: string;
      email?: string;
      password?: string;
    };

    if (!username || !email || !password) {
      return res
        .status(400)
        .json({ message: "username, email y password son requeridos" });
    }

    if (typeof username !== "string" || typeof email !== "string" || typeof password !== "string") {
      return res
        .status(400)
        .json({ message: "username, email y password deben ser strings" });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Email inválido" });
    }

    const users = usersCollection();

    const existing = await users.findOne({
      $or: [{ email }, { username }],
    });

    if (existing) {
      return res
        .status(409)
        .json({ message: "Usuario o email ya registrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser: User = {
      username,
      email,
      passwordHash,
      createdAt: new Date(),
    };

    await users.insertOne(newUser);

    return res.status(201).json({ message: "User created" });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

// POST /api/auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "email y password son requeridos" });
    }

    const users = usersCollection();
    const user = await users.findOne({ email });

    if (!user) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return res.status(401).json({ message: "Credenciales inválidas" });
    }

    const token = jwt.sign(
      { id: (user._id as ObjectId).toString(), email: user.email } as JwtPayload,
      SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({ token });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
