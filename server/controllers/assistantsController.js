const jsonStorage = require('../utils/jsonStorage');
const validators = require('../utils/validators');

const DAY_NAMES = {
  saturday: 'السبت',
  sunday: 'الأحد',
  monday: 'الاثنين',
  tuesday: 'الثلاثاء',
  wednesday: 'الأربعاء',
  thursday: 'الخميس',
  friday: 'الجمعة'
};

function withArabicDays(assistant) {
  return {
    ...assistant,
    workDaysAr: (assistant.workDays || []).map((day) => DAY_NAMES[day] || day)
  };
}

async function getAll(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    res.json({ success: true, data: data.assistants.map(withArabicDays) });
  } catch (err) {
    next(err);
  }
}

async function getById(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const assistant = data.assistants.find((item) => item.id === req.params.id);

    if (!assistant) {
      return res.status(404).json({ success: false, message: 'المعاون غير موجود' });
    }

    res.json({ success: true, data: withArabicDays(assistant) });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const raw = req.body || {};
    const assistant = {
      id: jsonStorage.generateId(),
      name: validators.sanitize(raw.name || ''),
      phone: validators.sanitize(raw.phone || ''),
      workDays: Array.isArray(raw.workDays) ? raw.workDays : (raw.workDays ? [raw.workDays] : [])
    };

    const { valid, errors } = validators.validateAssistant(assistant);
    if (!valid) {
      return res.status(400).json({ success: false, message: errors.join(', ') });
    }

    await jsonStorage.updateData((data) => {
      data.assistants.push(assistant);
    });

    await jsonStorage.logActivity('ADD_ASSISTANT', assistant.name);
    res.status(201).json({ success: true, data: withArabicDays(assistant) });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const raw = req.body || {};

    const assistant = await jsonStorage.updateData((data) => {
      const index = data.assistants.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('المعاون غير موجود');
        error.status = 404;
        throw error;
      }

      const updatedAssistant = {
        ...data.assistants[index],
        name: validators.sanitize(raw.name ?? data.assistants[index].name),
        phone: validators.sanitize(raw.phone ?? data.assistants[index].phone),
        workDays: Array.isArray(raw.workDays)
          ? raw.workDays
          : (raw.workDays ? [raw.workDays] : data.assistants[index].workDays || [])
      };

      const { valid, errors } = validators.validateAssistant(updatedAssistant);
      if (!valid) {
        const error = new Error(errors.join(', '));
        error.status = 400;
        throw error;
      }

      data.assistants[index] = updatedAssistant;
      return { response: withArabicDays(updatedAssistant) };
    });

    await jsonStorage.logActivity('UPDATE_ASSISTANT', assistant.name);
    res.json({ success: true, data: assistant });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const assistant = await jsonStorage.updateData((data) => {
      const index = data.assistants.findIndex((item) => item.id === req.params.id);
      if (index === -1) {
        const error = new Error('المعاون غير موجود');
        error.status = 404;
        throw error;
      }

      const removedAssistant = data.assistants[index];
      data.assistants.splice(index, 1);
      return { response: removedAssistant };
    });

    await jsonStorage.logActivity('DELETE_ASSISTANT', assistant.name);
    res.json({ success: true, message: 'تم حذف المعاون بنجاح' });
  } catch (err) {
    next(err);
  }
}

async function getWeeklySchedule(req, res, next) {
  try {
    const data = await jsonStorage.readData();
    const dayOrder = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];

    const schedule = dayOrder.map((day) => ({
      day,
      dayAr: DAY_NAMES[day],
      assistants: data.assistants
        .filter((assistant) => (assistant.workDays || []).includes(day))
        .map(withArabicDays)
    }));

    res.json({ success: true, data: schedule });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getById, create, update, remove, getWeeklySchedule };
