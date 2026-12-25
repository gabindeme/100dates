import { z } from "zod";

const requiredText = (max: number) => z.string().trim().min(1).max(max);
const email = z.string().trim().toLowerCase().pipe(z.email());
const username = requiredText(50).toLowerCase().regex(/^\S+$/);
// bcrypt ignores everything past 72 bytes, a longer limit only protects from abuse
const password = z.string().min(1).max(255);

const profile = {
  name: requiredText(100),
  forename: requiredText(100),
  username,
};

export const registerSchema = z.object({ ...profile, email, password, confirmPassword: password });

/** With Google the email comes from the verified token, so the one in the body is not even read. */
export const googleRegisterSchema = registerSchema.omit({ email: true }).extend({ idToken: z.string().min(1) });

export const googleLoginSchema = z.object({ idToken: z.string().min(1) });

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().optional(),
  email: z.string().trim().toLowerCase().optional(),
  password,
});

export const createUserSchema = z.object({ ...profile, email, password, role: z.string().optional() });

export const updateProfileSchema = z.object({ ...profile, email }).partial();

/** The admin form sends an empty password when it is left unchanged. */
export const adminUpdateUserSchema = updateProfileSchema.extend({
  role: z.string().optional(),
  password: z.string().max(255).optional(),
});

export const updatePasswordSchema = z.object({ currentPassword: password, newPassword: password, newPasswordConfirm: password });

export const deleteAccountSchema = z.object({ password });

export const createDateSchema = z.object({
  title: requiredText(200),
  category: requiredText(50),
  notes: z.string().trim().max(5000).optional(),
});

export const updateDateSchema = createDateSchema.partial();

export const toggleDateSchema = z.object({
  done: z.boolean(),
  date_realised: z.coerce.date().nullish(),
});

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const createCategorySchema = z.object({
  name: requiredText(50),
  color: color.optional(),
  icon: z.string().trim().max(50).optional(),
});

export const updateCategorySchema = createCategorySchema.partial();
