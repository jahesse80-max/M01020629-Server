# Lesson Store Backend

## Requirements

- Node.js 20.19 or newer
- MongoDB running locally, or a MongoDB connection string

## Run

```bash
npm install
npm start
```

On startup, the terminal reports whether the MongoDB connection succeeded.

## Deploy on Render

Create a Node web service connected to this repository. Use `npm install` as
the build command and `npm start` as the start command. In the service's
Environment settings, set `MONGODB_URI` to your MongoDB connection string and,
optionally, `MONGODB_DATABASE` to the database name. Do not commit credentials.
Render supplies `PORT` automatically. If deployment still fails, check the
service's build and runtime logs for the reported error.

The database helper reads configuration from `config.env`, falling back to
`.env`. Existing environment variables take precedence. Set `MONGODB_URI` to a
complete connection string, or use these settings in `config.env`:

```env
MONGODB_PREFIX=mongodb+srv://
MONGODB_USERNAME=your_username
MONGODB_PASSWORD=your_password
MONGODB_URL=@your-cluster.mongodb.net/
MONGODB_DATABASE=Johann876
```

`MONGODB_URL` includes the `@` and host, along with any desired path or query
parameters. The username and password are URL-encoded automatically. If both
forms are set, `MONGODB_URI` takes precedence. The default database name is
`Johann876`. Keep `config.env` private; it is ignored by Git.

The server does not currently define any HTTP routes, so visiting its URL
returns a 404 even when the service is running.