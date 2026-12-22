import { z } from 'zod';

/** Matches the Convex Auth password minimum. */
export const newPasswordSchema = z
  .string()
  .min(10, 'Must be at least 10 characters long.');

export const passwordFormSchema = z
  .object({
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: newPasswordSchema,
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords must match.',
    path: ['confirmPassword'],
  });

export type PasswordFormData = z.infer<typeof passwordFormSchema>;
