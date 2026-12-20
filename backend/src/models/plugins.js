// Makes every model return "id" (a string) instead of "_id" and hides "__v".
// This keeps the frontend simple: it can always use item.id.
export function cleanJson(schema) {
  schema.set('toJSON', {
    transform: function (doc, ret) {
      ret.id = ret._id.toString();
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  });
}
