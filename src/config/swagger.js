
import swaggerJsdoc from "swagger-jsdoc";

const options = {
  definition: {
    openapi: "3.0.0",

    info: {
      title: "BugTrace API",
      version: "1.0.0",
      description: "Bug reporting and management platform API",
    },

    servers: [
      {
        url: "http://localhost:3000",
        description: "Local development server",
      },
    ],

    tags: [
      {
        name: "Authentication",
        description: "User authentication and account management",
      },
      {
        name: "Workspaces",
        description: "Workspace and membership management",
      },
      {
        name: "Projects",
        description: "Project management within workspaces",
      },
      {
        name: "Bugs",
        description: "Bug reporting and management",
      },
      {
        name: "Comments",
        description: "Bug discussion and comments",
      },
      {
        name: "Notifications",
        description: "User notification management",
      },
      {
        name: "Dashboard",
        description: "Workspace statistics and analytics",
      },
    ],

    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
  },

  apis: ["./src/routes/*.js"],
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
