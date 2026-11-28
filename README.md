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

## API

- `GET /lessons` returns all lessons.
- `POST /orders` saves `{ "name", "phone", "lessonIDs", "space" }`.
- `PUT /lessons/:id` updates any supported lesson attribute: `topic`, `location`,
  `price`, `space`, or `image`.
- `GET /images/<filename>` serves files from `public/images`; missing files
  return a JSON 404 error.

Every request is logged to the server console with its method, URL, status code,
and response time.