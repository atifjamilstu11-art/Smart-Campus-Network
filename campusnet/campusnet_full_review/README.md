# CampusNet

A simulated university network used to demonstrate network monitoring, fault detection, and recovery.

## Run the project locally

You need Node.js installed.

1. Install the project packages:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open the local address shown in the terminal.

## Check the project

Run the TypeScript check:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

## Deploy to Netlify

Build command: `npm run build`

Publish directory: `dist`

The network data is simulated in the application. It does not connect to a live university network.
