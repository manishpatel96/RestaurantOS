import { prisma } from '../config/prisma.js';
import { PLATFORM_PERMISSIONS, PLATFORM_ROLE_TEMPLATES } from './platformPermissions.js';

let bootPromise = null;

export async function ensurePlatformRbacSeeded() {
  if (bootPromise) return bootPromise;

  bootPromise = (async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const [permCount, roleCount] = await Promise.all([
          prisma.platformPermission.count(),
          prisma.platformRole.count(),
        ]);

        if (permCount < PLATFORM_PERMISSIONS.length) {
          await prisma.platformPermission.createMany({
            data: PLATFORM_PERMISSIONS,
            skipDuplicates: true,
          });
        }

        if (roleCount < PLATFORM_ROLE_TEMPLATES.length) {
          await prisma.platformRole.createMany({
            data: PLATFORM_ROLE_TEMPLATES.map(({ code, name, description }) => ({
              code,
              name,
              description,
              isSystem: true,
            })),
            skipDuplicates: true,
          });
        }

      const [allPerms, roles] = await Promise.all([
        prisma.platformPermission.findMany({ select: { id: true, code: true } }),
        prisma.platformRole.findMany({
          include: {
            _count: { select: { rolePermissions: true } },
          },
        }),
      ]);

      const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));
      const templateMap = new Map(PLATFORM_ROLE_TEMPLATES.map((tpl) => [tpl.code, tpl]));

      const rpRows = [];
      let superAdminRole = null;

      for (const role of roles) {
        if (role.code === 'SUPER_ADMIN') {
          superAdminRole = role;
        }
        const tpl = templateMap.get(role.code);
        if (tpl && role._count.rolePermissions === 0) {
          for (const code of tpl.permissions) {
            const permissionId = permByCode.get(code);
            if (permissionId) {
              rpRows.push({ roleId: role.id, permissionId });
            }
          }
        }
      }

      if (rpRows.length > 0) {
        await prisma.platformRolePermission.createMany({
          data: rpRows,
          skipDuplicates: true,
        });
      }

      if (superAdminRole) {
        const superAdmins = await prisma.user.findMany({
          where: { isSuperAdmin: true },
          select: { id: true },
        });
        if (superAdmins.length > 0) {
          await prisma.platformStaffMembership.createMany({
            data: superAdmins.map((sa) => ({
              userId: sa.id,
              roleId: superAdminRole.id,
              department: 'Executive Platform Control',
              mfaRequired: false,
              isActive: true,
            })),
            skipDuplicates: true,
          });
        }
      }

      // Ensure demo tenants have distinct initial white-label branding profiles if missing
      const seedBrandDefaults = [
        {
          slug: 'spice-garden',
          primaryColor: '#F97316',
          secondaryColor: '#171923',
          accentColor: '#F59E0B',
          fontFamily: 'Plus Jakarta Sans',
          description: 'Authentic regional spices, tandoor classics & craft beverages served across Bengaluru.',
          customInvoiceBranding: true,
        },
        {
          slug: 'food-palace',
          primaryColor: '#15803D',
          secondaryColor: '#132A1E',
          accentColor: '#D97706',
          fontFamily: 'Plus Jakarta Sans',
          description: 'Artisan farm-to-table multi-cuisine kitchen & family dining experience.',
          customInvoiceBranding: true,
        },
      ];
      const brandingSeedRows = [];
      for (const preset of seedBrandDefaults) {
        const tenant = await prisma.restaurant.findUnique({
          where: { slug: preset.slug },
          select: { id: true, logoUrl: true, branding: { select: { id: true } } },
        });
        if (tenant && !tenant.branding) {
          brandingSeedRows.push({
            restaurantId: tenant.id,
            logoUrl: tenant.logoUrl || null,
            primaryColor: preset.primaryColor,
            secondaryColor: preset.secondaryColor,
            accentColor: preset.accentColor,
            fontFamily: preset.fontFamily,
            description: preset.description,
            customInvoiceBranding: preset.customInvoiceBranding,
          });
        }
      }
      if (brandingSeedRows.length > 0) {
        await prisma.restaurantBranding.createMany({
          data: brandingSeedRows,
          skipDuplicates: true,
        });
      }

      // Seed default Guest Wi-Fi, Table Games & Sample Combos for demo tenants
      const demoTenants = await prisma.restaurant.findMany({
        where: { slug: { in: ['spice-garden', 'food-palace'] } },
        include: {
          branches: { where: { isMain: true }, take: 1 },
          menuItems: { take: 6, where: { isAvailable: true }, orderBy: { id: 'asc' } },
          _count: { select: { wifiConfigs: true, comboDeals: true } },
        },
      });

      const wifiRows = [];
      const gameRows = [];
      for (const dt of demoTenants) {
        gameRows.push({
          restaurantId: dt.id,
          isEnabled: true,
          enabledGames: ['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'],
          pointsPerWin: 25,
          maxPointsPerSession: 100,
          rewardCouponCode: 'WELCOME10',
          welcomeMessage: `Play mini-games at ${dt.name} while your chef prepares your order & win loyalty points!`,
        });

        if (dt._count.wifiConfigs === 0) {
          wifiRows.push({
            restaurantId: dt.id,
            branchId: dt.branches[0]?.id || null,
            ssid: dt.slug === 'spice-garden' ? 'SpiceGarden_Guest_5G' : 'FoodPalace_Free_WiFi',
            password: dt.slug === 'spice-garden' ? 'Spice@2026' : 'Palace@2026',
            encryption: 'WPA',
            isHidden: false,
            isActive: true,
            note: 'Complimentary high-speed dining Wi-Fi for our table guests.',
          });
        }
      }
      if (gameRows.length > 0) {
        await prisma.tableGameSetting.createMany({ data: gameRows, skipDuplicates: true });
      }
      if (wifiRows.length > 0) {
        await prisma.guestWifiConfig.createMany({ data: wifiRows, skipDuplicates: true });
      }

      for (const dt of demoTenants) {
        if (dt._count.comboDeals === 0 && dt.menuItems.length >= 2) {
          const m0 = dt.menuItems[0];
          const m1 = dt.menuItems[1];
          const m2 = dt.menuItems[2] || m0;
          await prisma.comboDeal.createMany({
            data: [
              {
                restaurantId: dt.id,
                name: 'Royal Chef Meal Combo',
                code: `COMBO-${dt.id}`,
                description: `Includes ${m0.name} + ${m1.name} at a special curated bundle price!`,
                dealType: 'MEAL_COMBO',
                badgeText: 'SAVE 20%',
                comboPrice: Math.max(99, Math.round((Number(m0.basePrice) + Number(m1.basePrice)) * 0.8)),
                discountPercent: 20,
                recommendedItemIds: [m2.id],
                isActive: true,
              },
              {
                restaurantId: dt.id,
                name: `Buy 1 Get 1 · ${m1.name}`,
                code: `BOGO-${dt.id}`,
                description: `Order 1 ${m1.name} and get another complimentary on dine-in & QR orders!`,
                dealType: 'BOGO',
                badgeText: 'BUY 1 GET 1',
                buyQty: 1,
                getQty: 1,
                discountPercent: 50,
                comboPrice: Number(m1.basePrice),
                isActive: true,
              },
              {
                restaurantId: dt.id,
                name: 'Evening Happy Hour Feast',
                code: `HAPPY-${dt.id}`,
                description: 'Flat ₹100 off signature chef specials from 16:00 to 21:00!',
                dealType: 'TIME_BASED_OFFER',
                badgeText: 'HAPPY HOUR',
                discountAmount: 100,
                validFromTime: '16:00',
                validToTime: '21:00',
                comboPrice: Math.max(99, Number(m2.basePrice) - 50),
                isActive: true,
              },
            ],
            skipDuplicates: true,
          }).catch(() => {});

          const createdCombos = await prisma.comboDeal.findMany({ where: { restaurantId: dt.id } });
          for (const cb of createdCombos) {
            if (cb.dealType === 'MEAL_COMBO') {
              await prisma.comboDealItem.createMany({
                data: [
                  { comboDealId: cb.id, menuItemId: m0.id, quantity: 1 },
                  { comboDealId: cb.id, menuItemId: m1.id, quantity: 1 },
                ],
                skipDuplicates: true,
              });
            } else if (cb.dealType === 'BOGO') {
              await prisma.comboDealItem.createMany({
                data: [{ comboDealId: cb.id, menuItemId: m1.id, quantity: 2 }],
                skipDuplicates: true,
              });
            } else {
              await prisma.comboDealItem.createMany({
                data: [{ comboDealId: cb.id, menuItemId: m2.id, quantity: 1 }],
                skipDuplicates: true,
              });
            }
          }
        }
      }
      return;
      } catch (err) {
        if (err?.code === 'P2034' && attempt < 2) {
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
          continue;
        }
        bootPromise = null;
        throw err;
      }
    }
  })();

  return bootPromise;
}
