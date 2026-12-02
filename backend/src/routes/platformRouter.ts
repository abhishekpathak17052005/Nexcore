import { z } from "zod";
import { router, superadminProcedure } from "../core/trpc";
import {
  getPlatformOverview,
  listPlatformAttendance,
  listPlatformConsultants,
  listPlatformUsers,
  platformCreateOrganization,
  platformCreateUser,
  platformDeleteOrganization,
  platformUpdateUser,
} from "../platformDb";

const platformRoleSchema = z.enum([
  "superadmin",
  "admin",
  "manager",
  "finance",
  "consultant",
  "user",
]);

const userStatusSchema = z.enum(["active", "disabled"]);

export const platformRouter = router({
  overview: superadminProcedure.query(() => getPlatformOverview()),
  consultants: superadminProcedure
    .input(
      z
        .object({
          organizationId: z.string().min(1).optional(),
          query: z.string().trim().max(120).optional(),
        })
        .optional()
    )
    .query(({ input }) => listPlatformConsultants(input)),
  users: superadminProcedure
    .input(
      z
        .object({
          organizationId: z.string().min(1).optional(),
          role: platformRoleSchema.optional(),
          query: z.string().trim().max(120).optional(),
        })
        .optional()
    )
    .query(({ input }) => listPlatformUsers(input)),
  attendance: superadminProcedure
    .input(
      z
        .object({
          organizationId: z.string().min(1).optional(),
        })
        .optional()
    )
    .query(({ input }) => listPlatformAttendance(input)),
  createOrganization: superadminProcedure
    .input(
      z.object({
        name: z
          .string()
          .trim()
          .min(2, "Name must be at least 2 characters")
          .max(100),
        slug: z
          .string()
          .trim()
          .min(2, "Identifier must be at least 2 characters")
          .max(50),
        description: z.string().trim().max(500).optional().nullable(),
      })
    )
    .mutation(({ ctx, input }) =>
      platformCreateOrganization({
        name: input.name,
        slug: input.slug,
        description: input.description,
        createdByUserId: ctx.user.id,
      })
    ),
  deleteOrganization: superadminProcedure
    .input(z.object({ organizationId: z.string().min(1) }))
    .mutation(({ input }) => platformDeleteOrganization(input.organizationId)),
  createUser: superadminProcedure
    .input(
      z.object({
        name: z.string().trim().min(1, "Name is required").max(100),
        email: z.string().trim().email("Invalid email address"),
        password: z
          .string()
          .min(8, "Password must be at least 8 characters")
          .max(128),
        role: platformRoleSchema,
        organizationId: z.string().min(1).nullable().optional(),
        consultantId: z.string().min(1).nullable().optional(),
      })
    )
    .mutation(({ input }) => platformCreateUser(input)),
  updateUser: superadminProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        role: platformRoleSchema.optional(),
        status: userStatusSchema.optional(),
        organizationId: z.string().min(1).nullable().optional(),
        consultantId: z.string().min(1).nullable().optional(),
      })
    )
    .mutation(({ ctx, input }) => platformUpdateUser(ctx.user.id, input)),
});
