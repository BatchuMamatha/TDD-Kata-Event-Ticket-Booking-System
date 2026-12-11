import type { Request, Response } from 'express';
import type { AuthService } from '../services/AuthService.js';
import type { LoginInput, RegisterInput } from '../types/auth.js';

/**
 * HTTP controller for user registration and login endpoints.
 */
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.register(req.body as RegisterInput);
    res.status(201).json(result);
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const result = await this.authService.login(req.body as LoginInput);
    res.status(200).json(result);
  };
}
