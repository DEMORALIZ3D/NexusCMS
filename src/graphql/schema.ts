export const schema = `
  type Content {
    id: ID!
    title: String!
    body: String
    createdAt: String
    updatedAt: String
  }

  type Query {
    hello: String
    getContent: [Content]
  }

  type Mutation {
    createContent(title: String!, body: String): Content
  }
`;
