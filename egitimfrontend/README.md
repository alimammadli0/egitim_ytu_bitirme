# University Education Demo

A Next.js application for exploring Turkish university data with comprehensive department information.

## Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/alimammadli0/egitim.git
   cd egitim
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Add the Atlas Data File:**
   Due to GitHub's file size limits, the large atlas data file (`cleaned_atlas.json`, ~444MB) is not included in the repository. 
   
   **To enable atlas features, you need to:**
   - Obtain the `cleaned_atlas.json` file
   - Place it in the `public/data/` directory
   - The file should contain comprehensive university department data

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. **Open your browser:**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Features

- **University Browser**: Explore universities with detailed information
- **Department Viewer**: View department-specific data including:
  - Admission quotas and placement rates
  - Score requirements and averages
  - Gender distribution statistics
  - Geographic distribution of students
- **Search & Filter**: Find specific universities and departments
- **Atlas Integration**: Enhanced data from the comprehensive atlas dataset (when available)

## Data Files

- `yurt_bilgileri.json` - Dormitory information
- `uni_bilgi.json` - Basic university information  
- `cleaned_atlas.json` - Comprehensive atlas data (excluded from git, needs to be added manually)

## Technology Stack

- Next.js 14
- TypeScript
- Tailwind CSS
- React

## File Structure

```
src/
├── app/
│   ├── components/
│   │   ├── UniversitySidebar.tsx    # Main university browser
│   │   └── DepartmentViewer.tsx     # Department data display
│   └── utils/
│       └── atlasDataManager.ts      # Atlas data handling
public/
└── data/
    ├── yurt_bilgileri.json
    ├── uni_bilgi.json
    └── cleaned_atlas.json          # (Not in git - add manually)
```

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
