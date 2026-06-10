import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { config } from 'dotenv';

config({ quiet: true });

const prisma = new PrismaClient();

const demoUser = {
    username: 'demo',
    email: 'demo@scinews.local',
    password: 'Password123!'
};

const adminUser = {
    username: 'admin',
    email: 'admin@scinews.local',
    password: 'AdminPassword123!'
};

const seedArxivCategories = [
    { code: 'cs.AI', label: 'Artificial Intelligence', group: 'Computer Science' },
    { code: 'cs.LG', label: 'Machine Learning', group: 'Computer Science' },
    { code: 'cs.CL', label: 'Computation and Language', group: 'Computer Science' },
    { code: 'cs.CV', label: 'Computer Vision and Pattern Recognition', group: 'Computer Science' },
    { code: 'cs.IR', label: 'Information Retrieval', group: 'Computer Science' },
    { code: 'cs.DL', label: 'Digital Libraries', group: 'Computer Science' },
    { code: 'stat.ML', label: 'Machine Learning', group: 'Statistics' }
];

const seedTopics = [
    {
        name: 'Machine Learning',
        normalizedName: 'machine learning',
        query: 'machine learning',
        categoryCodes: ['cs.LG', 'stat.ML']
    },
    {
        name: 'Natural Language Processing',
        normalizedName: 'natural language processing',
        query: 'natural language processing',
        categoryCodes: ['cs.CL']
    },
    {
        name: 'Computer Vision',
        normalizedName: 'computer vision',
        query: 'computer vision',
        categoryCodes: ['cs.CV', 'cs.AI']
    }
];

const seedPapers = [
    {
        id: '2401.00001',
        title: 'Efficient Transformer Models for Scientific Paper Recommendation',
        abstract:
            'We study efficient transformer architectures for recommending scientific papers based on user topics, abstracts, and citation-inspired signals.',
        authors: ['Ada Nguyen', 'Minh Tran'],
        categories: ['cs.IR', 'cs.LG'],
        publishDate: new Date('2024-01-05T00:00:00.000Z'),
        sourceLink: 'https://arxiv.org/abs/2401.00001',
        pdfLink: 'https://arxiv.org/pdf/2401.00001',
        summary: 'A sample seeded paper about transformer-based scientific recommendation.',
        topicNormalizedName: 'machine learning',
        query: 'machine learning recommendation'
    },
    {
        id: '2402.00002',
        title: 'Cache-First Summarization of Research Abstracts',
        abstract:
            'This paper presents cache-first summarization workflows for research abstracts to reduce repeated provider calls while preserving useful summaries.',
        authors: ['Linh Pham', 'Grace Hopper'],
        categories: ['cs.CL', 'cs.DL'],
        publishDate: new Date('2024-02-12T00:00:00.000Z'),
        sourceLink: 'https://arxiv.org/abs/2402.00002',
        pdfLink: 'https://arxiv.org/pdf/2402.00002',
        summary: 'A sample seeded paper about cache-first abstract summarization.',
        topicNormalizedName: 'natural language processing',
        query: 'natural language processing summarization'
    },
    {
        id: '2403.00003',
        title: 'Robust Visual Representation Learning for Scientific Figures',
        abstract:
            'We investigate robust computer vision techniques for extracting useful representations from figures in scientific documents.',
        authors: ['Katherine Johnson', 'Alan Turing'],
        categories: ['cs.CV', 'cs.AI'],
        publishDate: new Date('2024-03-20T00:00:00.000Z'),
        sourceLink: 'https://arxiv.org/abs/2403.00003',
        pdfLink: 'https://arxiv.org/pdf/2403.00003',
        summary: null,
        topicNormalizedName: 'computer vision',
        query: 'computer vision scientific figures'
    }
];

async function main(): Promise<void> {
    const passwordHash = await bcrypt.hash(demoUser.password, Number(process.env.BCRYPT_COST ?? 12));

    const user = await prisma.user.upsert({
        where: { email: demoUser.email },
        update: { username: demoUser.username, passwordHash },
        create: { username: demoUser.username, email: demoUser.email, passwordHash }
    });

    const adminPasswordHash = await bcrypt.hash(adminUser.password, Number(process.env.BCRYPT_COST ?? 12));
    await prisma.user.upsert({
        where: { email: adminUser.email },
        update: { username: adminUser.username, passwordHash: adminPasswordHash, role: 'ADMIN' },
        create: {
            username: adminUser.username,
            email: adminUser.email,
            passwordHash: adminPasswordHash,
            role: 'ADMIN'
        }
    });

    await Promise.all(
        seedArxivCategories.map((category) =>
            prisma.arxivCategory.upsert({
                where: { code: category.code },
                update: { label: category.label, group: category.group },
                create: category
            })
        )
    );

    const topics = await Promise.all(
        seedTopics.map(async (topic) => {
            const existingTopic = await prisma.topic.findFirst({
                where: {
                    normalizedName: topic.normalizedName,
                    visibility: 'CURATED',
                    createdByUserId: null
                }
            });

            const persistedTopic = existingTopic
                ? await prisma.topic.update({
                    where: { id: existingTopic.id },
                    data: {
                        name: topic.name,
                        query: topic.query,
                        visibility: 'CURATED',
                        createdByUserId: null
                    }
                })
                : await prisma.topic.create({
                    data: {
                        name: topic.name,
                        normalizedName: topic.normalizedName,
                        query: topic.query,
                        visibility: 'CURATED',
                        createdByUserId: null
                    }
                });

            await prisma.topicCategory.deleteMany({ where: { topicId: persistedTopic.id } });
            await Promise.all(
                topic.categoryCodes.map((categoryCode) =>
                    prisma.topicCategory.create({
                        data: { topicId: persistedTopic.id, categoryCode }
                    })
                )
            );

            return persistedTopic;
        })
    );
    const topicsByName = new Map(topics.map((topic) => [topic.normalizedName, topic]));

    for (const topic of topics) {
        await prisma.userTopic.upsert({
            where: { userId_topicId: { userId: user.id, topicId: topic.id } },
            update: {},
            create: { userId: user.id, topicId: topic.id }
        });
    }

    for (const paper of seedPapers) {
        const topic = topicsByName.get(paper.topicNormalizedName);
        if (!topic) {
            throw new Error(`Seed topic not found: ${paper.topicNormalizedName}`);
        }

        await prisma.paper.upsert({
            where: { id: paper.id },
            update: {
                title: paper.title,
                abstract: paper.abstract,
                authors: paper.authors,
                categories: paper.categories,
                publishDate: paper.publishDate,
                sourceLink: paper.sourceLink,
                pdfLink: paper.pdfLink,
                summary: paper.summary
            },
            create: {
                id: paper.id,
                title: paper.title,
                abstract: paper.abstract,
                authors: paper.authors,
                categories: paper.categories,
                publishDate: paper.publishDate,
                sourceLink: paper.sourceLink,
                pdfLink: paper.pdfLink,
                summary: paper.summary
            }
        });

        await prisma.paperTopic.upsert({
            where: { paperId_topicId: { paperId: paper.id, topicId: topic.id } },
            update: { query: paper.query },
            create: { paperId: paper.id, topicId: topic.id, query: paper.query }
        });
    }

    await prisma.favorite.upsert({
        where: { userId_paperId: { userId: user.id, paperId: seedPapers[0].id } },
        update: {},
        create: { userId: user.id, paperId: seedPapers[0].id }
    });

    console.log('Seed completed: demo/admin users, topics, papers, subscriptions, and favorite are present.');
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });