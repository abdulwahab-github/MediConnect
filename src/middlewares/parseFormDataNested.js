module.exports.parseFormDataNested = (req, res, next) => {
  const nested = {};

  Object.keys(req.body).forEach((key) => {
    const match = key.match(/^(\w+)\[(\d+)\]\[(\w+)\]$/);
    if (match) {
      const [, group, index, field] = match;
      if (!nested[group]) nested[group] = [];
      if (!nested[group][index]) nested[group][index] = {};
      nested[group][index][field] = req.body[key];
    } else {
      try {
        // Try to parse if it's a JSON stringified object/array
        nested[key] = JSON.parse(req.body[key]);
      } catch (e) {
        nested[key] = req.body[key]; // keep as string
      }
    }
  });

  req.body = nested;
  next();
};
