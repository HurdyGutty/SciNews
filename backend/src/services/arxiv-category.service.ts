import type { ArxivCategory } from '@prisma/client';

import { prisma, type PrismaDatabase } from '../models/prisma.js';

export class ArxivCategoryService {
    constructor(private readonly db: PrismaDatabase = prisma) { }

    listCategories(): Promise<ArxivCategory[]> {
        return this.db.arxivCategory.findMany({
            orderBy: [{ group: 'asc' }, { code: 'asc' }]
        });
    }
}

export const arxivCategoryService = new ArxivCategoryService();