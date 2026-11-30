import React from 'react';
import { useEffect, useRef, useState } from 'react';
import * as _ from 'lodash';
import {
  Popover,
  Card,
  Box,
  TextField,
  Typography,
  Button,
  Chip,
  Tooltip,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { Dataset } from '../../types/dataset';
import { useAlert } from 'contexts/AlertContextProvider';
import { hasSpecialCharacters } from 'services/utils';
import en from 'utils/locales/en.json'

interface EditDatasetTagsProps {
  open: boolean;
  anchorEl: HTMLElement | null;
  handleClose: () => void;
  dataset: Dataset;
  handleSave: (dataset: Dataset, tags: string[], initialTags: string[]) => Promise<void>;
}

const EditDatasetTags: React.FC<EditDatasetTagsProps> = ({
  open,
  anchorEl,
  handleClose,
  dataset,
  handleSave,
}) => {
  const textRef: any = useRef(undefined);
  const [disable, setDisable] = useState<boolean>(true);
  const [initialTags, setInitialTags] = useState<string[]>([]);
  const [tagsData, setTagsData] = useState<string[]>(_.get(dataset, 'tags') || []);
  const { showAlert } = useAlert();
  const maxTagsLimit: any = 5;

  const checkInput = (newTag: string) => {
    if (newTag !== undefined && newTag !== null && newTag !== '') {
      const exists = _.findIndex(tagsData, (tag: string) => tag === _.trim(_.toUpper(newTag)));
      if (exists > -1) {
        showAlert('Tag already exists', "error");
        return false;
      }
      if (hasSpecialCharacters(newTag)) {
        showAlert('Tag cannot have special characters', "error")
        return false;
      }
      if (_.size(newTag) > 20) {
        showAlert('Tag cannot have more than 20 characters', "error");
        return false;
      }
      return true;
    }
    return false;
  }

  const addTag = (e: any) => {
    const newTag: string = _.trim(_.toUpper(textRef.current.value));
    if (checkInput(newTag)) {
      if (tagsData.length >= maxTagsLimit) {
        showAlert(en.maxTagsLimit.replace('{maxTagsLimit}', maxTagsLimit), "error");
      } else {
        setTagsData((prevState: string[]) => {
          const data = [...prevState, newTag];
          textRef.current.value = '';
          return data;
        });
        setDisable(false)
      }
    }
  }

  const [saving, setSaving] = useState(false);

  // The caller closes the popover on success; on failure it stays open with the edits.
  const saveTags = async () => {
    setSaving(true);
    try {
      await handleSave(dataset, tagsData, initialTags);
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement> | any) => {
    const tagLength = _.get(e, ["target", "value", "length"])
    setDisable(tagLength)
  }

  const deleteTag = (tag: string) => {
    setTagsData((prevState: string[]) => {
      const data = _.filter(prevState, (tagd: string) => tagd !== tag);
      return data;
    });
    setDisable(false);
  };

  useEffect(() => {
    setTagsData(_.get(dataset, 'tags') || []);
    setInitialTags(_.get(dataset, 'tags') || []);
  }, [dataset]);

  return (
    <Popover
      open={open}
      anchorEl={anchorEl}
      onClose={handleClose}
      anchorOrigin={{
        vertical: 'bottom',
        horizontal: 'left',
      }}
      disablePortal={false}
      PaperProps={{ sx: { minWidth: '30vw' } }}
    >
      <Card elevation={3} sx={{ border: '0.12rem solid #dadde9' }}>
        <Box p={2} position="relative">
          <TextField
            inputRef={textRef}
            fullWidth
            label="Edit tags..."
            inputProps={{ maxLength: 20 }}
            disabled={saving}
            onChange={handleChange}
            onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
              if (e.key === 'Enter') addTag(e);
            }}
            InputProps={{
              endAdornment: (
                <InputAdornment position="end">
                  <Button
                    aria-label="add item"
                    onClick={addTag}
                    disabled={saving}
                    sx={{ mr: 1, fontSize: '1.25rem' }}
                    startIcon={<AddIcon sx={{ fontSize: '1.25rem' }} />}
                  >
                    <Typography variant="h6">Add</Typography>
                  </Button>
                </InputAdornment>
              ),
            }}
          />
          <Box
            display="flex"
            alignItems="center"
            flexWrap="wrap"
            flexGrow={1}
            gap={1}
            my={1}
          >
            {tagsData &&
              tagsData.map((tag: string, index: number) => (
                <Tooltip title={tag} key={index}>
                  <Chip
                    key={index}
                    size="small"
                    variant="outlined"
                    color="primary"
                    label={
                      <Typography variant="body2" align="left">
                        {tag}
                      </Typography>
                    }
                    onDelete={saving ? undefined : () => deleteTag(tag)}
                  />
                </Tooltip>
              ))}
            {tagsData.length < 1 && <Typography variant='caption'>No tags available</Typography>}
          </Box>
        </Box>
        <Box
          p={1}
          m={1}
          display="flex"
          justifyContent="space-between"
          alignItems="center"
        >
          <Button variant="outlined" onClick={handleClose} size="small">
            Discard
          </Button>
          <Button
            variant="contained"
            onClick={saveTags}
            disabled={disable || saving}
            size="small"
            startIcon={
              saving ? (
                <CircularProgress size={14} color="inherit" />
              ) : undefined
            }
          >
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </Box>
      </Card>
    </Popover>
  );
};

export default EditDatasetTags;
